package vn.edu.ctu.distributed.service;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.ctu.distributed.common.BusinessRuleException;
import vn.edu.ctu.distributed.common.ResourceNotFoundException;
import vn.edu.ctu.distributed.domain.Course;
import vn.edu.ctu.distributed.domain.Department;
import vn.edu.ctu.distributed.repository.CourseRepository;
import vn.edu.ctu.distributed.repository.DepartmentRepository;
import vn.edu.ctu.distributed.web.dto.SubjectDtos.CreateSubjectRequest;
import vn.edu.ctu.distributed.web.dto.SubjectDtos.SubjectListResponse;
import vn.edu.ctu.distributed.web.dto.SubjectDtos.SubjectResponse;
import vn.edu.ctu.distributed.web.dto.SubjectDtos.UpdateSubjectRequest;

import java.util.Comparator;
import java.util.List;
import java.util.Locale;

/**
 * Subject catalog backed directly by {@code hoc_phan} (no {@code mon_hoc}/{@code phien_ban_mon_hoc}).
 * Catalog rows use placeholder semester {@link #CATALOG_SEMESTER}; offerings live in {@code hoc_ky_hoc_phan}.
 */
@Service
public class SubjectService {

    /** Placeholder semester for catalog-only rows created from "Thêm Môn học". */
    public static final String CATALOG_SEMESTER = "DANH_MUC";

    private final CourseRepository courseRepository;
    private final DepartmentRepository departmentRepository;

    public SubjectService(CourseRepository courseRepository, DepartmentRepository departmentRepository) {
        this.courseRepository = courseRepository;
        this.departmentRepository = departmentRepository;
    }

    @Transactional(readOnly = true)
    public SubjectListResponse listActiveSubjects(Integer deptId, String q) {
        String normQ = (q != null && !q.isBlank()) ? q.trim() : null;
        List<SubjectResponse> items = courseRepository.searchCourses(null, deptId, normQ).stream()
                .sorted(Comparator.comparing(Course::getCourseId, String.CASE_INSENSITIVE_ORDER))
                .map(this::toDto)
                .toList();
        return new SubjectListResponse(items);
    }

    @Transactional
    public SubjectResponse createSubject(CreateSubjectRequest req) {
        String code = normalizeCode(req.subjectCode());
        if (code.isEmpty()) {
            throw new BusinessRuleException("Mã môn học không được để trống", "Subject code must not be blank");
        }
        if (courseRepository.existsById(code)) {
            throw new BusinessRuleException(
                    "Mã học phần/môn học đã tồn tại: " + code,
                    "Course/subject code already exists: " + code
            );
        }

        Department dept = departmentRepository.findById(req.deptId())
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Không tìm thấy khoa với mã: " + req.deptId(),
                        "Department not found: " + req.deptId()
                ));

        // Catalog defaults only — real weights are set when opening a semester offering.
        int mWeight = req.midtermWeight() != null ? req.midtermWeight() : 40;
        int fWeight = req.finalWeight() != null ? req.finalWeight() : 60;

        Course course = new Course();
        course.setCourseId(code);
        course.setCourseName(req.subjectName().trim());
        course.setCredits(req.credits());
        course.setDepartment(dept);
        course.setSemester(CATALOG_SEMESTER);
        course.setLecturerName("Chưa phân công");
        course.setEnrolledCount(0);
        course.setMidtermWeight(mWeight);
        course.setFinalWeight(fWeight);

        return toDto(courseRepository.save(course));
    }

    @Transactional
    public SubjectResponse updateSubject(String subjectCode, UpdateSubjectRequest req) {
        String code = normalizeCode(subjectCode);
        Course course = courseRepository.findById(code)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Không tìm thấy học phần/môn học với mã: " + code,
                        "Course/subject not found: " + code
                ));

        Department dept = departmentRepository.findById(req.deptId())
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Không tìm thấy khoa với mã: " + req.deptId(),
                        "Department not found: " + req.deptId()
                ));

        course.setCourseName(req.subjectName().trim());
        course.setDepartment(dept);
        // Keep existing catalog default weights unless the client sends new ones.
        if (req.midtermWeight() != null) {
            course.setMidtermWeight(req.midtermWeight());
        }
        if (req.finalWeight() != null) {
            course.setFinalWeight(req.finalWeight());
        }

        return toDto(courseRepository.save(course));
    }

    private String normalizeCode(String raw) {
        return raw != null ? raw.trim().toUpperCase(Locale.ROOT) : "";
    }

    private SubjectResponse toDto(Course c) {
        Department dept = c.getDepartment();
        return new SubjectResponse(
                null,
                c.getCourseId(),
                c.getCourseId(),
                c.getCourseName(),
                c.getCredits(),
                dept != null ? dept.getDeptId() : null,
                dept != null ? dept.getDeptName() : null,
                c.getMidtermWeight(),
                c.getFinalWeight(),
                null,
                1,
                Boolean.TRUE,
                null
        );
    }
}
