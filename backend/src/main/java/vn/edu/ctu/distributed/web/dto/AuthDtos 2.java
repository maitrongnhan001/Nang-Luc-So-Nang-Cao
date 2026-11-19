package vn.edu.ctu.distributed.web.dto;

import jakarta.validation.constraints.NotBlank;

public final class AuthDtos {

    private AuthDtos() {}

    public record LoginRequest(
            @NotBlank(message = "Tên đăng nhập không được để trống")
            String username,
            @NotBlank(message = "Mật khẩu không được để trống")
            String password
    ) {}

    public record LoginResponse(
            String token,
            String username,
            String fullName,
            String role,
            int servedByNode
    ) {}
}
