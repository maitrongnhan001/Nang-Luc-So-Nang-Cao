package vn.edu.ctu.distributed.web.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.List;

public final class UserDtos {

    private UserDtos() {}

    public record UserResponse(
            Long id,
            String username,
            String fullName,
            String email,
            String role,
            String status,
            Instant createdAt,
            Instant updatedAt
    ) {}

    public record UserListResponse(List<UserResponse> items) {}

    public record CreateUserRequest(
            @NotBlank(message = "Tên đăng nhập không được để trống")
            @Size(min = 3, max = 60, message = "Tên đăng nhập phải từ 3 đến 60 ký tự")
            String username,
            @NotBlank(message = "Mật khẩu không được để trống")
            @Size(min = 6, max = 100, message = "Mật khẩu phải từ 6 đến 100 ký tự")
            String password,
            @NotBlank(message = "Họ và tên không được để trống")
            @Size(max = 120, message = "Họ và tên tối đa 120 ký tự")
            String fullName,
            @Size(max = 120, message = "Email tối đa 120 ký tự")
            String email
    ) {}

    public record UpdateUserRequest(
            @NotBlank(message = "Họ và tên không được để trống")
            @Size(max = 120, message = "Họ và tên tối đa 120 ký tự")
            String fullName,
            @Size(max = 120, message = "Email tối đa 120 ký tự")
            String email,
            @Size(max = 100, message = "Mật khẩu mới tối đa 100 ký tự")
            String newPassword,
            String status
    ) {}
}
