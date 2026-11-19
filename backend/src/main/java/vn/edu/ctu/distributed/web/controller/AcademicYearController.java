package vn.edu.ctu.distributed.web.controller;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import vn.edu.ctu.distributed.common.ApiResponse;
import vn.edu.ctu.distributed.common.BusinessRuleException;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/academic-years")
public class AcademicYearController {

    private final JdbcTemplate jdbcTemplate;

    public AcademicYearController(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    public record SemesterDto(int id, String code, String name, int semesterNum) {}
    public record AcademicYearDto(int id, String name, int startYear, int endYear, List<SemesterDto> semesters) {}
    public record CreateAcademicYearRequest(String name, Integer startYear, Integer endYear) {}

    @GetMapping
    public ApiResponse<List<AcademicYearDto>> getAcademicYears() {
        String sqlYears = "SELECT id_nam_hoc, ten_nam_hoc, nam_bat_dau, nam_ket_thuc FROM nam_hoc ORDER BY nam_bat_dau DESC";
        List<Map<String, Object>> yearRows = jdbcTemplate.queryForList(sqlYears);

        List<AcademicYearDto> result = new ArrayList<>();
        for (Map<String, Object> y : yearRows) {
            int yearId = ((Number) y.get("id_nam_hoc")).intValue();
            String yearName = (String) y.get("ten_nam_hoc");
            int startYear = ((Number) y.get("nam_bat_dau")).intValue();
            int endYear = ((Number) y.get("nam_ket_thuc")).intValue();

            String sqlHk = "SELECT id_hk, ma_hk, ten_hk, hoc_ky_so FROM hk WHERE id_nam_hoc = ? ORDER BY hoc_ky_so ASC";
            List<Map<String, Object>> hkRows = jdbcTemplate.queryForList(sqlHk, yearId);
            List<SemesterDto> semesters = new ArrayList<>();
            for (Map<String, Object> h : hkRows) {
                semesters.add(new SemesterDto(
                        ((Number) h.get("id_hk")).intValue(),
                        (String) h.get("ma_hk"),
                        (String) h.get("ten_hk"),
                        ((Number) h.get("hoc_ky_so")).intValue()
                ));
            }

            result.add(new AcademicYearDto(yearId, yearName, startYear, endYear, semesters));
        }

        return ApiResponse.ok(result);
    }

    @PostMapping
    public ApiResponse<AcademicYearDto> createAcademicYear(@RequestBody CreateAcademicYearRequest req) {
        if (req.name() == null || req.name().isBlank()) {
            throw new BusinessRuleException(
                    "Tên năm học không được để trống (ví dụ: 2025 - 2026)",
                    "Academic year name must not be blank"
            );
        }
        int startYear = req.startYear() != null ? req.startYear() : 2025;
        int endYear = req.endYear() != null ? req.endYear() : startYear + 1;
        String name = req.name().trim();

        // Check duplicate name
        Integer count = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM nam_hoc WHERE ten_nam_hoc = ?",
                Integer.class,
                name
        );
        if (count != null && count > 0) {
            throw new BusinessRuleException(
                    "Năm học '" + name + "' đã tồn tại trong hệ thống!",
                    "Academic year already exists: " + name
            );
        }

        Integer maxYearId = jdbcTemplate.queryForObject("SELECT COALESCE(MAX(id_nam_hoc), 0) FROM nam_hoc", Integer.class);
        int nextYearId = (maxYearId != null ? maxYearId : 0) + 1;

        jdbcTemplate.update(
                "INSERT INTO nam_hoc (id_nam_hoc, ten_nam_hoc, nam_bat_dau, nam_ket_thuc) VALUES (?, ?, ?, ?)",
                nextYearId, name, startYear, endYear
        );

        Integer maxHkId = jdbcTemplate.queryForObject("SELECT COALESCE(MAX(id_hk), 0) FROM hk", Integer.class);
        int nextHkId = (maxHkId != null ? maxHkId : 0) + 1;

        String hk1Code = name + " HK1";
        String hk1Name = "Học kỳ 1 Năm học " + name;
        jdbcTemplate.update(
                "INSERT INTO hk (id_hk, ma_hk, ten_hk, hoc_ky_so, id_nam_hoc, id_khoa) VALUES (?, ?, ?, 1, ?, 1)",
                nextHkId, hk1Code, hk1Name, nextYearId
        );

        String hk2Code = name + " HK2";
        String hk2Name = "Học kỳ 2 Năm học " + name;
        jdbcTemplate.update(
                "INSERT INTO hk (id_hk, ma_hk, ten_hk, hoc_ky_so, id_nam_hoc, id_khoa) VALUES (?, ?, ?, 2, ?, 1)",
                nextHkId + 1, hk2Code, hk2Name, nextYearId
        );

        List<SemesterDto> semesters = List.of(
                new SemesterDto(nextHkId, hk1Code, hk1Name, 1),
                new SemesterDto(nextHkId + 1, hk2Code, hk2Name, 2)
        );

        return ApiResponse.ok(new AcademicYearDto(nextYearId, name, startYear, endYear, semesters));
    }
}
