package vn.edu.ctu.distributed.web.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.List;

public final class TeacherDtos {

    private TeacherDtos() {}

    public record TeacherResponse(
            Long id,
            String fullName,
            String email,
            String phone,
            String degree,
            Instant createdAt,
            Integer deptId
    ) {}

    public record TeacherListResponse(List<TeacherResponse> items) {}

    public record CreateTeacherRequest(
            @NotBlank(message = "Tên giảng viên không được để trống")
            @Size(max = 120, message = "Tên giảng viên tối đa 120 ký tự")
            String fullName,
            @Size(max = 120, message = "Email tối đa 120 ký tự")
            String email,
            @Size(max = 30, message = "Số điện thoại tối đa 30 ký tự")
            String phone,
            @Size(max = 60, message = "Học vị tối đa 60 ký tự")
            String degree,
            Integer deptId
    ) {}
}
