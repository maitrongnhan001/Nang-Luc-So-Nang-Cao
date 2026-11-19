package vn.edu.ctu.distributed.web.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

public final class StudentDtos {

    private StudentDtos() {}

    public record DepartmentResponse(
            Integer deptId,
            String deptCode,
            String deptName,
            String facultyHead,
            Integer baseNodeAffinity
    ) {}

    public record DepartmentListResponse(List<DepartmentResponse> items) {}

    public record StudentSummaryResponse(
            long totalStudents,
            long activeStudents,
            long onLeaveStudents,
            long graduatedStudents
    ) {}

    public record StudentResponse(
            String studentId,
            String fullName,
            LocalDate dob,
            String gender,
            Integer deptId,
            String deptName,
            BigDecimal gpa,
            BigDecimal gpaTrend,
            String academicStatus,
            Instant updatedAt
    ) {}

    public record NextStudentIdResponse(String nextStudentId) {}

    public record CreateStudentRequest(
            String studentId,
            @NotBlank(message = "fullName must not be blank")
            String fullName,
            @NotNull(message = "dob is required")
            LocalDate dob,
            @NotBlank(message = "gender is required")
            @Pattern(regexp = "MALE|FEMALE", message = "gender must be MALE or FEMALE")
            String gender,
            @NotNull(message = "deptId is required")
            Integer deptId,
            @Pattern(regexp = "ACTIVE|ON_LEAVE|GRADUATED", message = "academicStatus must be ACTIVE, ON_LEAVE, or GRADUATED")
            String academicStatus
    ) {}

    public record UpdateStudentRequest(
            @NotBlank(message = "fullName must not be blank")
            String fullName,
            @NotNull(message = "dob is required")
            LocalDate dob,
            @NotBlank(message = "gender is required")
            @Pattern(regexp = "MALE|FEMALE", message = "gender must be MALE or FEMALE")
            String gender,
            @NotNull(message = "deptId is required")
            Integer deptId,
            @Pattern(regexp = "ACTIVE|ON_LEAVE|GRADUATED", message = "academicStatus must be ACTIVE, ON_LEAVE, or GRADUATED")
            String academicStatus
    ) {}
}
