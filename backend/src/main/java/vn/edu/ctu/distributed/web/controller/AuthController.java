package vn.edu.ctu.distributed.web.controller;

import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import vn.edu.ctu.distributed.common.ApiResponse;
import vn.edu.ctu.distributed.common.BusinessRuleException;
import vn.edu.ctu.distributed.config.ClusterNodeProperties;
import vn.edu.ctu.distributed.domain.AppUser;
import vn.edu.ctu.distributed.service.UserService;
import vn.edu.ctu.distributed.web.dto.AuthDtos.*;

import java.time.Duration;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final ClusterNodeProperties props;
    private final StringRedisTemplate masterRedis;
    private final UserService userService;
    private final Map<String, LoginResponse> sessionFallback = new ConcurrentHashMap<>();

    public AuthController(
            ClusterNodeProperties props,
            @Qualifier("masterStringRedisTemplate") StringRedisTemplate masterRedis,
            UserService userService
    ) {
        this.props = props;
        this.masterRedis = masterRedis;
        this.userService = userService;
    }

    @PostMapping("/login")
    public ApiResponse<LoginResponse> login(@Valid @RequestBody LoginRequest req) {
        AppUser user = userService.authenticate(req.username(), req.password());

        String token = UUID.randomUUID().toString();
        LoginResponse response = new LoginResponse(
                token,
                user.getUsername(),
                user.getFullName(),
                user.getRole(),
                props.getNodeId()
        );
        sessionFallback.put(token, response);

        try {
            masterRedis.opsForValue().set(
                    "auth:session:" + token,
                    user.getUsername() + "|" + user.getFullName() + "|" + user.getRole(),
                    Duration.ofHours(12)
            );
        } catch (Exception ignored) {
        }

        return ApiResponse.ok(response);
    }

    @GetMapping("/me")
    public ApiResponse<LoginResponse> me(@RequestHeader(value = "Authorization", required = false) String authHeader) {
        if (authHeader == null || !authHeader.startsWith("Bearer ")) {
            throw new BusinessRuleException("Vui lòng đăng nhập để thực hiện thao tác này", "Unauthorized");
        }
        String token = authHeader.substring(7).trim();
        LoginResponse cached = sessionFallback.get(token);
        if (cached != null) {
            return ApiResponse.ok(cached);
        }
        try {
            String raw = masterRedis.opsForValue().get("auth:session:" + token);
            if (raw != null) {
                String[] parts = raw.split("\\|");
                return ApiResponse.ok(new LoginResponse(token, parts[0], parts[1], parts[2], props.getNodeId()));
            }
        } catch (Exception ignored) {
        }
        throw new BusinessRuleException("Phiên đăng nhập đã hết hạn hoặc không hợp lệ", "Session expired");
    }
}
