package vn.edu.ctu.distributed.service;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.ctu.distributed.common.BusinessRuleException;
import vn.edu.ctu.distributed.repository.AcademicYearRepository;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/**
 * Shared transactional service for querying and creating academic years and default semesters (HK1, HK2).
 */
@Service
public class AcademicYearService {

    private final AcademicYearRepository academicYearRepository;

    public AcademicYearService(AcademicYearRepository academicYearRepository) {
        this.academicYearRepository = academicYearRepository;
    }

    public record SemesterDto(int id, String code, String name, int semesterNum) {}

    public record AcademicYearDto(int id, String name, int startYear, int endYear, List<SemesterDto> semesters) {}

    public record CreateAcademicYearRequest(String name, Integer startYear, Integer endYear) {}

    @Transactional(readOnly = true)
    public List<AcademicYearDto> getAcademicYears() {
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

        return result;
    }

    @Transactional(readOnly = true)
    public boolean existsByName(String name) {
        if (name == null || name.isBlank()) {
            return false;
        }
        return academicYearRepository.existsByName(name.trim());
    }

    @Transactional
    public AcademicYearDto createAcademicYear(CreateAcademicYearRequest req) {
        if (req == null || req.name() == null || req.name().isBlank()) {
            throw new BusinessRuleException(
                    "Tên năm học không được để trống (ví dụ: 2025 - 2026)",
                    "Academic year name must not be blank"
            );
        }
        int startYear = req.startYear() != null ? req.startYear() : 2025;
        int endYear = req.endYear() != null ? req.endYear() : startYear + 1;
        String name = req.name().trim().replaceAll("\\s+", " ");

        if (startYear < 2000 || endYear > 2100) {
            throw new BusinessRuleException(
                    "Năm học phải nằm trong khoảng 2000 - 2100!",
                    "Academic year must be between 2000 and 2100"
            );
        }

        if (endYear <= startYear) {
            throw new BusinessRuleException(
                    "Năm kết thúc phải lớn hơn năm bắt đầu!",
                    "End year must be greater than start year"
            );
        }

        if (academicYearRepository.existsDuplicate(name, startYear, endYear)) {
            throw new BusinessRuleException(
                    "Năm học '" + name + "' (" + startYear + " - " + endYear + ") đã tồn tại trong hệ thống!",
                    "Academic year already exists: " + name
            );
        }

        int nextYearId = academicYearRepository.findMaxAcademicYearId() + 1;
        academicYearRepository.insertAcademicYear(nextYearId, name, startYear, endYear);

        int nextHkId = academicYearRepository.findMaxSemesterId() + 1;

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

        return new AcademicYearDto(nextYearId, name, startYear, endYear, semesters);
    }
}
