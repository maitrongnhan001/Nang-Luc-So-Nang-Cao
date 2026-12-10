package vn.edu.ctu.distributed.service;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.ctu.distributed.common.BusinessRuleException;
import vn.edu.ctu.distributed.domain.Teacher;
import vn.edu.ctu.distributed.repository.TeacherRepository;
import vn.edu.ctu.distributed.web.dto.TeacherDtos.CreateTeacherRequest;
import vn.edu.ctu.distributed.web.dto.TeacherDtos.TeacherListResponse;
import vn.edu.ctu.distributed.web.dto.TeacherDtos.TeacherResponse;

import java.time.Instant;
import java.util.List;

@Service
public class TeacherService {

    private final TeacherRepository teacherRepository;

    public TeacherService(TeacherRepository teacherRepository) {
        this.teacherRepository = teacherRepository;
    }

    @Transactional(readOnly = true)
    public TeacherListResponse listTeachers(String q, Integer deptId) {
        String normQ = (q != null && !q.isBlank()) ? q.trim() : null;
        List<TeacherResponse> items = teacherRepository.search(normQ, deptId).stream()
                .map(this::toDto)
                .toList();
        return new TeacherListResponse(items);
    }

    @Transactional
    public TeacherResponse createTeacher(CreateTeacherRequest req) {
        String fullName = req.fullName() != null ? req.fullName().trim() : "";
        if (fullName.isEmpty()) {
            throw new BusinessRuleException(
                    "Tên giảng viên không được để trống!",
                    "Teacher full name must not be blank"
            );
        }
        if (teacherRepository.existsByFullNameIgnoreCase(fullName)) {
            throw new BusinessRuleException(
                    "Giảng viên '" + fullName + "' đã tồn tại trong danh sách!",
                    "Teacher already exists: " + fullName
            );
        }

        Teacher teacher = new Teacher();
        teacher.setFullName(fullName);
        teacher.setEmail(trimOrNull(req.email()));
        teacher.setPhone(trimOrNull(req.phone()));
        teacher.setDegree(trimOrNull(req.degree()));
        teacher.setDeptId(req.deptId());
        teacher.setCreatedAt(Instant.now());

        return toDto(teacherRepository.save(teacher));
    }

    private String trimOrNull(String raw) {
        return (raw != null && !raw.isBlank()) ? raw.trim() : null;
    }

    private TeacherResponse toDto(Teacher t) {
        return new TeacherResponse(
                t.getId(),
                t.getFullName(),
                t.getEmail(),
                t.getPhone(),
                t.getDegree(),
                t.getCreatedAt(),
                t.getDeptId()
        );
    }
}
