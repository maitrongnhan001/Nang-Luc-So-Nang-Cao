package vn.edu.ctu.distributed.web.controller;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import vn.edu.ctu.distributed.common.ApiResponse;
import vn.edu.ctu.distributed.common.BusinessRuleException;
import vn.edu.ctu.distributed.repository.AcademicYearRepository;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/academic-years")
public class AcademicYearController {

    private final AcademicYearRepository academicYearRepository;

    public AcademicYearController(AcademicYearRepository academicYearRepository) {
        this.academicYearRepository = academicYearRepository;
    }

    public record SemesterDto(int id, String code, String name, int semesterNum) {}
    public record AcademicYearDto(int id, String name, int startYear, int endYear, List<SemesterDto> semesters) {}
    public record CreateAcademicYearRequest(String name, Integer startYear, Integer endYear) {}

    @GetMapping
    public ApiResponse<List<AcademicYearDto>> getAcademicYears() {
        List<Map<String, Object>> yearRows = academicYearRepository.findAllAcademicYears();

        List<AcademicYearDto> result = new ArrayList<>();
        for (Map<String, Object> y : yearRows) {
            int yearId = ((Number) y.get("id_nam_hoc")).intValue();
            String yearName = (String) y.get("ten_nam_hoc");
            int startYear = ((Number) y.get("nam_bat_dau")).intValue();
            int endYear = ((Number) y.get("nam_ket_thuc")).intValue();

            List<Map<String, Object>> hkRows = academicYearRepository.findSemestersByYearId(yearId);
            List<SemesterDto> semesters = new ArrayList<>();
            for (Map<String, Object> h : hkRows) {
                semesters.add(new SemesterDto(
                        ((Number) h.get("id_hoc_ky")).intValue(),
                        (String) h.get("ma_hoc_ky"),
                        (String) h.get("ten_hoc_ky"),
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
        if (academicYearRepository.existsByName(name)) {
            throw new BusinessRuleException(
                    "Năm học '" + name + "' đã tồn tại trong hệ thống!",
                    "Academic year already exists: " + name
            );
        }

        int maxYearId = academicYearRepository.findMaxAcademicYearId();
        int nextYearId = maxYearId + 1;

        academicYearRepository.insertAcademicYear(nextYearId, name, startYear, endYear);

        int maxHkId = academicYearRepository.findMaxSemesterId();
        int nextHkId = maxHkId + 1;

        String hk1Code = name + " HK1";
        String hk1Name = "Học kỳ 1 Năm học " + name;
        academicYearRepository.insertSemester(nextHkId, hk1Code, hk1Name, 1, nextYearId, 1);

        String hk2Code = name + " HK2";
        String hk2Name = "Học kỳ 2 Năm học " + name;
        academicYearRepository.insertSemester(nextHkId + 1, hk2Code, hk2Name, 2, nextYearId, 1);

        List<SemesterDto> semesters = List.of(
                new SemesterDto(nextHkId, hk1Code, hk1Name, 1),
                new SemesterDto(nextHkId + 1, hk2Code, hk2Name, 2)
        );

        return ApiResponse.ok(new AcademicYearDto(nextYearId, name, startYear, endYear, semesters));
    }
}
