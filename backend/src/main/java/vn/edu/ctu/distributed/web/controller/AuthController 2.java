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
    private final Map<String, LoginResponse> sessionFallback = new ConcurrentHashMap<>();

    private static final Map<String, String[]> ACCOUNTS = Map.of(
            "admin", new String[]{"admin123", "Quản trị viên Hệ thống", "ADMIN"},
            "gv01", new String[]{"123456", "TS. Nguyễn Văn An", "LECTURER"}
    );

    public AuthController(
            ClusterNodeProperties props,
            @Qualifier("masterStringRedisTemplate") StringRedisTemplate masterRedis
    ) {
        this.props = props;
        this.masterRedis = masterRedis;
    }

    @PostMapping("/login")
    public ApiResponse<LoginResponse> login(@Valid @RequestBody LoginRequest req) {
        String uname = req.username().trim().toLowerCase();
        String[] account = ACCOUNTS.get(uname);
        if (account == null || !account[0].equals(req.password())) {
            throw new BusinessRuleException(
                    "Tên đăng nhập hoặc mật khẩu không chính xác",
                    "Invalid username or password"
            );
        }

        String token = UUID.randomUUID().toString();
        LoginResponse response = new LoginResponse(token, uname, account[1], account[2], props.getNodeId());
        sessionFallback.put(token, response);

        try {
            masterRedis.opsForValue().set("auth:session:" + token, uname + "|" + account[1] + "|" + account[2], Duration.ofHours(12));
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
