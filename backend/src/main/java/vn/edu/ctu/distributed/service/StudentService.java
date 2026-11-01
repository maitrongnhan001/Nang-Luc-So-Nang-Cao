package vn.edu.ctu.distributed.service;

import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.ctu.distributed.common.DuplicateResourceException;
import vn.edu.ctu.distributed.common.PagedResponse;
import vn.edu.ctu.distributed.common.ResourceNotFoundException;
import vn.edu.ctu.distributed.config.RedisDataSeeder;
import vn.edu.ctu.distributed.domain.Department;
import vn.edu.ctu.distributed.domain.Student;
import vn.edu.ctu.distributed.repository.DepartmentRepository;
import vn.edu.ctu.distributed.repository.StudentRepository;
import vn.edu.ctu.distributed.web.dto.StudentDtos.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

@Service
public class StudentService {

    private final StudentRepository studentRepository;
    private final DepartmentRepository departmentRepository;
    private final StringRedisTemplate masterRedis;

    public StudentService(
            StudentRepository studentRepository,
            DepartmentRepository departmentRepository,
            @Qualifier("masterStringRedisTemplate") StringRedisTemplate masterRedis
    ) {
        this.studentRepository = studentRepository;
        this.departmentRepository = departmentRepository;
        this.masterRedis = masterRedis;
    }

    @Transactional(readOnly = true)
    public DepartmentListResponse listDepartments() {
        List<DepartmentResponse> items = departmentRepository.findAll(Sort.by("deptId")).stream()
                .map(d -> new DepartmentResponse(
                        d.getDeptId(),
                        d.getDeptCode(),
                        d.getDeptName(),
                        d.getFacultyHead(),
                        d.getBaseNodeAffinity()
                ))
                .toList();
        return new DepartmentListResponse(items);
    }

    @Transactional(readOnly = true)
    public StudentSummaryResponse getSummary() {
        long total = studentRepository.count();
        long active = studentRepository.countByAcademicStatus("ACTIVE");
        long onLeave = studentRepository.countByAcademicStatus("ON_LEAVE");
        long graduated = studentRepository.countByAcademicStatus("GRADUATED");
        return new StudentSummaryResponse(total, active, onLeave, graduated);
    }

    @Transactional(readOnly = true)
    public PagedResponse<StudentResponse> searchStudents(Integer deptId, String status, String q, int page, int size) {
        int safeSize = Math.min(Math.max(size, 1), 100);
        int safePage = Math.max(page, 0);
        Page<Student> result = studentRepository.searchStudents(
                deptId,
                status,
                q,
                PageRequest.of(safePage, safeSize, Sort.by(Sort.Direction.ASC, "studentId"))
        );

        List<StudentResponse> items = result.getContent().stream()
                .map(this::toDto)
                .toList();

        return new PagedResponse<>(
                items,
                result.getNumber(),
                result.getSize(),
                result.getTotalElements(),
                result.getTotalPages()
        );
    }

    @Transactional(readOnly = true)
    public StudentResponse getStudent(String studentId) {
        Student student = studentRepository.findById(studentId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Không tìm thấy sinh viên mã " + studentId,
                        "Student not found: " + studentId
                ));
        return toDto(student);
    }

    @Transactional
    public StudentResponse createStudent(CreateStudentRequest req) {
        if (studentRepository.existsById(req.studentId())) {
            throw new DuplicateResourceException(
                    "Mã sinh viên " + req.studentId() + " đã tồn tại",
                    "Student ID " + req.studentId() + " already exists"
            );
        }
        Department dept = departmentRepository.findById(req.deptId())
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Không tìm thấy khoa ID " + req.deptId(),
                        "Department not found: " + req.deptId()
                ));

        Student student = new Student();
        student.setStudentId(req.studentId().trim());
        student.setFullName(req.fullName().trim());
        student.setDob(req.dob());
        student.setGender(req.gender());
        student.setDepartment(dept);
        student.setGpa(new BigDecimal("3.00"));
        student.setGpaTrend(BigDecimal.ZERO);
        student.setAcademicStatus(req.academicStatus() != null ? req.academicStatus() : "ACTIVE");
        student.setUpdatedAt(Instant.now());

        Student saved = studentRepository.save(student);
        syncLeaderboardSafely(saved.getStudentId(), saved.getGpa());
        return toDto(saved);
    }

    @Transactional
    public StudentResponse updateStudent(String studentId, UpdateStudentRequest req) {
        Student student = studentRepository.findById(studentId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Không tìm thấy sinh viên mã " + studentId,
                        "Student not found: " + studentId
                ));
        Department dept = departmentRepository.findById(req.deptId())
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Không tìm thấy khoa ID " + req.deptId(),
                        "Department not found: " + req.deptId()
                ));

        student.setFullName(req.fullName().trim());
        student.setDob(req.dob());
        student.setGender(req.gender());
        student.setDepartment(dept);
        if (req.academicStatus() != null) {
            student.setAcademicStatus(req.academicStatus());
        }
        student.setUpdatedAt(Instant.now());

        Student saved = studentRepository.save(student);
        return toDto(saved);
    }

    @Transactional
    public void deleteStudent(String studentId) {
        if (!studentRepository.existsById(studentId)) {
            throw new ResourceNotFoundException(
                    "Không tìm thấy sinh viên mã " + studentId,
                    "Student not found: " + studentId
            );
        }
        studentRepository.deleteById(studentId);
        try {
            masterRedis.opsForZSet().remove(RedisDataSeeder.KEY_LEADERBOARD, studentId);
            masterRedis.delete("student:transcript:" + studentId);
        } catch (Exception ignored) {
        }
    }

    private void syncLeaderboardSafely(String studentId, BigDecimal gpa) {
        try {
            masterRedis.opsForZSet().add(RedisDataSeeder.KEY_LEADERBOARD, studentId, gpa.doubleValue());
        } catch (Exception ignored) {
        }
    }

    private StudentResponse toDto(Student s) {
        return new StudentResponse(
                s.getStudentId(),
                s.getFullName(),
                s.getDob(),
                s.getGender(),
                s.getDepartment().getDeptId(),
                s.getDepartment().getDeptName(),
                s.getGpa(),
                s.getGpaTrend(),
                s.getAcademicStatus(),
                s.getUpdatedAt()
        );
    }
}
