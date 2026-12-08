package vn.edu.ctu.distributed.service;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.ctu.distributed.common.BusinessRuleException;
import vn.edu.ctu.distributed.common.ResourceNotFoundException;
import vn.edu.ctu.distributed.domain.Department;
import vn.edu.ctu.distributed.domain.Subject;
import vn.edu.ctu.distributed.domain.SubjectVersion;
import vn.edu.ctu.distributed.repository.CourseRepository;
import vn.edu.ctu.distributed.repository.DepartmentRepository;
import vn.edu.ctu.distributed.repository.SubjectRepository;
import vn.edu.ctu.distributed.repository.SubjectVersionRepository;
import vn.edu.ctu.distributed.web.dto.SubjectDtos.CreateSubjectRequest;
import vn.edu.ctu.distributed.web.dto.SubjectDtos.SubjectListResponse;
import vn.edu.ctu.distributed.web.dto.SubjectDtos.SubjectResponse;
import vn.edu.ctu.distributed.web.dto.SubjectDtos.UpdateSubjectRequest;

import java.time.Instant;
import java.util.List;
import java.util.Locale;

/**
 * Manages the independent Subject Catalog (`mon_hoc` & immutable `phien_ban_mon_hoc` versions).
 * Updating a subject always creates a new version and a non-overlapping `ma_hoc_phan` (`courseCode`)
 * so historical course offerings and student grades remain untouched.
 */
@Service
public class SubjectService {

    private static final int MAX_COURSE_CODE_LEN = 20;

    private final SubjectRepository subjectRepository;
    private final SubjectVersionRepository subjectVersionRepository;
    private final DepartmentRepository departmentRepository;
    private final CourseRepository courseRepository;

    public SubjectService(
            SubjectRepository subjectRepository,
            SubjectVersionRepository subjectVersionRepository,
            DepartmentRepository departmentRepository,
            CourseRepository courseRepository
    ) {
        this.subjectRepository = subjectRepository;
        this.subjectVersionRepository = subjectVersionRepository;
        this.departmentRepository = departmentRepository;
        this.courseRepository = courseRepository;
    }

    @Transactional(readOnly = true)
    public SubjectListResponse listActiveSubjects(Integer deptId, String q) {
        String normQ = (q != null && !q.isBlank()) ? q.trim() : null;
        List<SubjectResponse> items = subjectVersionRepository.findActiveVersions(deptId, normQ).stream()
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
        if (subjectRepository.existsById(code)) {
            throw new BusinessRuleException(
                    "Mã môn học đã tồn tại: " + code,
                    "Subject code already exists: " + code
            );
        }

        int mWeight = req.midtermWeight() != null ? req.midtermWeight() : 40;
        int fWeight = req.finalWeight() != null ? req.finalWeight() : 60;
        validateWeights(mWeight, fWeight);

        Department dept = departmentRepository.findById(req.deptId())
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Không tìm thấy khoa với mã: " + req.deptId(),
                        "Department not found: " + req.deptId()
                ));

        String initialCourseCode = code;
        int suffixIdx = 1;
        while (isCourseCodeTaken(initialCourseCode)) {
            String suffix = "_" + suffixIdx++;
            String base = code.length() + suffix.length() <= MAX_COURSE_CODE_LEN
                    ? code
                    : code.substring(0, Math.max(1, MAX_COURSE_CODE_LEN - suffix.length()));
            initialCourseCode = base + suffix;
        }

        Instant now = Instant.now();
        Subject subject = new Subject();
        subject.setSubjectCode(code);
        subject.setCurrentVersion(1);
        subject.setCreatedAt(now);
        subject.setUpdatedAt(now);
        subjectRepository.save(subject);

        SubjectVersion v1 = new SubjectVersion();
        v1.setSubject(subject);
        v1.setCourseCode(initialCourseCode);
        v1.setVersion(1);
        v1.setSubjectName(req.subjectName().trim());
        v1.setCredits(req.credits());
        v1.setDepartment(dept);
        v1.setMidtermWeight(mWeight);
        v1.setFinalWeight(fWeight);
        v1.setDescription(trimOrNull(req.description()));
        v1.setActive(Boolean.TRUE);
        v1.setCreatedAt(now);

        return toDto(subjectVersionRepository.save(v1));
    }

    @Transactional
    public SubjectResponse updateSubject(String subjectCode, UpdateSubjectRequest req) {
        String code = normalizeCode(subjectCode);
        Subject subject = subjectRepository.findById(code)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Không tìm thấy môn học với mã: " + code,
                        "Subject not found: " + code
                ));

        SubjectVersion current = subjectVersionRepository.findBySubject_SubjectCodeAndActiveTrue(code)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Không tìm thấy phiên bản hiện hành của môn học: " + code,
                        "Active subject version not found: " + code
                ));

        int mWeight = req.midtermWeight() != null ? req.midtermWeight() : 40;
        int fWeight = req.finalWeight() != null ? req.finalWeight() : 60;
        validateWeights(mWeight, fWeight);

        Department dept = departmentRepository.findById(req.deptId())
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Không tìm thấy khoa với mã: " + req.deptId(),
                        "Department not found: " + req.deptId()
                ));

        Instant now = Instant.now();
        current.setSubjectName(req.subjectName().trim());
        current.setDepartment(dept);
        current.setMidtermWeight(mWeight);
        current.setFinalWeight(fWeight);
        current.setDescription(trimOrNull(req.description()));
        SubjectVersion savedVersion = subjectVersionRepository.save(current);

        subject.setUpdatedAt(now);
        subjectRepository.save(subject);

        return toDto(savedVersion);
    }

    private boolean isCourseCodeTaken(String courseCode) {
        return subjectVersionRepository.existsByCourseCode(courseCode) || courseRepository.existsById(courseCode);
    }

    private void validateWeights(int midtermWeight, int finalWeight) {
        if (midtermWeight < 0 || finalWeight < 0) {
            throw new BusinessRuleException(
                    "Tỉ lệ điểm không được là số âm!",
                    "Grade weights cannot be negative"
            );
        }
        if (finalWeight < 40) {
            throw new BusinessRuleException(
                    "Tỉ lệ điểm cuối kỳ không được nhỏ hơn 40%!",
                    "Final score weight cannot be less than 40%"
            );
        }
        if (midtermWeight + finalWeight != 100) {
            throw new BusinessRuleException(
                    "Tổng tỉ lệ điểm quá trình và cuối kỳ phải bằng đúng 100%!",
                    "Sum of midterm and final weights must equal 100%"
            );
        }
    }

    private String normalizeCode(String raw) {
        return raw != null ? raw.trim().toUpperCase(Locale.ROOT) : "";
    }

    private String trimOrNull(String raw) {
        return (raw != null && !raw.isBlank()) ? raw.trim() : null;
    }

    private SubjectResponse toDto(SubjectVersion v) {
        Department dept = v.getDepartment();
        return new SubjectResponse(
                v.getId(),
                v.getSubject().getSubjectCode(),
                v.getCourseCode(),
                v.getSubjectName(),
                v.getCredits(),
                dept != null ? dept.getDeptId() : null,
                dept != null ? dept.getDeptName() : null,
                v.getMidtermWeight(),
                v.getFinalWeight(),
                v.getDescription(),
                v.getVersion(),
                v.getActive(),
                v.getCreatedAt()
        );
    }
}
