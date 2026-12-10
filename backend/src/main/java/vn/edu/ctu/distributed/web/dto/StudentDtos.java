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
            @NotBlank(message = "Họ và tên sinh viên không được để trống")
            String fullName,
            @NotNull(message = "Ngày sinh là bắt buộc")
            LocalDate dob,
            @NotBlank(message = "Giới tính là bắt buộc")
            @Pattern(regexp = "MALE|FEMALE", message = "Giới tính phải là MALE hoặc FEMALE")
            String gender,
            @NotNull(message = "Mã khoa là bắt buộc")
            Integer deptId,
            @Pattern(regexp = "ACTIVE|ON_LEAVE|GRADUATED", message = "Trạng thái học tập không hợp lệ")
            String academicStatus
    ) {}

    public record UpdateStudentRequest(
            @NotBlank(message = "Họ và tên sinh viên không được để trống")
            String fullName,
            @NotNull(message = "Ngày sinh là bắt buộc")
            LocalDate dob,
            @NotBlank(message = "Giới tính là bắt buộc")
            @Pattern(regexp = "MALE|FEMALE", message = "Giới tính phải là MALE hoặc FEMALE")
            String gender,
            @NotNull(message = "Mã khoa là bắt buộc")
            Integer deptId,
            @Pattern(regexp = "ACTIVE|ON_LEAVE|GRADUATED", message = "Trạng thái học tập không hợp lệ")
            String academicStatus
    ) {}
}
