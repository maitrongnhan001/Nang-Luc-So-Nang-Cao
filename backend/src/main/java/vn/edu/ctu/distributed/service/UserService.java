package vn.edu.ctu.distributed.service;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.ctu.distributed.common.BusinessRuleException;
import vn.edu.ctu.distributed.common.ResourceNotFoundException;
import vn.edu.ctu.distributed.domain.AppUser;
import vn.edu.ctu.distributed.repository.AppUserRepository;
import vn.edu.ctu.distributed.web.dto.UserDtos.CreateUserRequest;
import vn.edu.ctu.distributed.web.dto.UserDtos.UpdateUserRequest;
import vn.edu.ctu.distributed.web.dto.UserDtos.UserListResponse;
import vn.edu.ctu.distributed.web.dto.UserDtos.UserResponse;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Instant;
import java.util.HexFormat;
import java.util.List;
import java.util.Locale;
import java.util.Map;

@Service
public class UserService {

    private static final String ROLE_ADMIN = "ADMIN";
    private static final String STATUS_ACTIVE = "ACTIVE";
    private static final String STATUS_LOCKED = "LOCKED";
    private static final String SHA256_PREFIX = "sha256:";

    private final AppUserRepository userRepository;

    public UserService(AppUserRepository userRepository) {
        this.userRepository = userRepository;
    }

    @Transactional(readOnly = true)
    public UserListResponse listUsers(String q, String status) {
        String normQ = trimOrNull(q);
        String normStatus = trimOrNull(status);
        List<UserResponse> items = userRepository.search(normQ, normStatus).stream()
                .map(this::toDto)
                .toList();
        return new UserListResponse(items);
    }

    @Transactional
    public UserResponse createUser(CreateUserRequest req) {
        String username = req.username() != null ? req.username().trim().toLowerCase(Locale.ROOT) : "";
        if (username.length() < 3) {
            throw new BusinessRuleException(
                    "Tên đăng nhập phải có ít nhất 3 ký tự!",
                    "Username must be at least 3 characters"
            );
        }
        if (username.contains(" ")) {
            throw new BusinessRuleException(
                    "Tên đăng nhập không được chứa khoảng trắng!",
                    "Username cannot contain spaces"
            );
        }
        if (userRepository.existsByUsernameIgnoreCase(username)) {
            throw new BusinessRuleException(
                    "Tên đăng nhập '" + username + "' đã tồn tại!",
                    "Username already exists: " + username
            );
        }

        Instant now = Instant.now();
        AppUser user = new AppUser();
        user.setUsername(username);
        user.setPasswordHash(hashPassword(req.password()));
        user.setFullName(req.fullName().trim());
        user.setEmail(trimOrNull(req.email()));
        user.setRole(ROLE_ADMIN);
        user.setStatus(STATUS_ACTIVE);
        user.setCreatedAt(now);
        user.setUpdatedAt(now);

        return toDto(userRepository.save(user));
    }

    @Transactional
    public UserResponse updateUser(Long id, UpdateUserRequest req) {
        AppUser user = userRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Không tìm thấy người dùng mã: " + id,
                        "User not found: " + id
                ));

        String nextStatus = user.getStatus();
        if (req.status() != null && !req.status().isBlank()) {
            String upper = req.status().trim().toUpperCase(Locale.ROOT);
            if (!STATUS_ACTIVE.equals(upper) && !STATUS_LOCKED.equals(upper)) {
                throw new BusinessRuleException(
                        "Trạng thái người dùng không hợp lệ (chỉ hỗ trợ ACTIVE hoặc LOCKED)!",
                        "Invalid user status"
                );
            }
            if (STATUS_LOCKED.equals(upper) && STATUS_ACTIVE.equalsIgnoreCase(user.getStatus())) {
                long activeAdmins = userRepository.countByRoleIgnoreCaseAndStatusIgnoreCase(ROLE_ADMIN, STATUS_ACTIVE);
                if (activeAdmins <= 1) {
                    throw new BusinessRuleException(
                            "Không thể khóa quản trị viên hoạt động cuối cùng của hệ thống!",
                            "Cannot lock the last active ADMIN user"
                    );
                }
            }
            nextStatus = upper;
        }

        if (req.newPassword() != null && !req.newPassword().isBlank()) {
            if (req.newPassword().length() < 6) {
                throw new BusinessRuleException(
                        "Mật khẩu mới phải có ít nhất 6 ký tự!",
                        "New password must be at least 6 characters"
                );
            }
            user.setPasswordHash(hashPassword(req.newPassword()));
        }

        user.setFullName(req.fullName().trim());
        user.setEmail(trimOrNull(req.email()));
        user.setRole(ROLE_ADMIN);
        user.setStatus(nextStatus);
        user.setUpdatedAt(Instant.now());

        return toDto(userRepository.save(user));
    }

    @Transactional
    public Map<String, Object> deleteUser(Long id) {
        AppUser user = userRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Không tìm thấy người dùng mã: " + id,
                        "User not found: " + id
                ));

        if (ROLE_ADMIN.equalsIgnoreCase(user.getRole()) && STATUS_ACTIVE.equalsIgnoreCase(user.getStatus())) {
            long activeAdmins = userRepository.countByRoleIgnoreCaseAndStatusIgnoreCase(ROLE_ADMIN, STATUS_ACTIVE);
            if (activeAdmins <= 1) {
                throw new BusinessRuleException(
                        "Không thể xóa quản trị viên hoạt động cuối cùng của hệ thống!",
                        "Cannot delete the last active ADMIN user"
                );
            }
        }

        userRepository.delete(user);
        return Map.of("deleted", true, "id", id, "username", user.getUsername());
    }

    @Transactional(readOnly = true)
    public AppUser authenticate(String username, String rawPassword) {
        String uname = username != null ? username.trim().toLowerCase(Locale.ROOT) : "";
        if (uname.isEmpty() || rawPassword == null || rawPassword.isEmpty()) {
            throw new BusinessRuleException(
                    "Tên đăng nhập hoặc mật khẩu không chính xác",
                    "Invalid username or password"
            );
        }

        AppUser user = userRepository.findByUsernameIgnoreCase(uname)
                .orElseThrow(() -> new BusinessRuleException(
                        "Tên đăng nhập hoặc mật khẩu không chính xác",
                        "Invalid username or password"
                ));

        if (!STATUS_ACTIVE.equalsIgnoreCase(user.getStatus())) {
            throw new BusinessRuleException(
                    "Tài khoản đã bị khóa, vui lòng liên hệ quản trị viên",
                    "Account is locked"
            );
        }

        if (!verifyPassword(rawPassword, user.getPasswordHash())) {
            throw new BusinessRuleException(
                    "Tên đăng nhập hoặc mật khẩu không chính xác",
                    "Invalid username or password"
            );
        }

        return user;
    }

    public String hashPassword(String rawPassword) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hash = digest.digest(rawPassword.getBytes(StandardCharsets.UTF_8));
            return SHA256_PREFIX + HexFormat.of().formatHex(hash);
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException("SHA-256 algorithm unavailable", ex);
        }
    }

    public boolean verifyPassword(String rawPassword, String storedHash) {
        if (rawPassword == null || storedHash == null) {
            return false;
        }
        String candidate = hashPassword(rawPassword);
        return MessageDigest.isEqual(
                candidate.getBytes(StandardCharsets.UTF_8),
                storedHash.getBytes(StandardCharsets.UTF_8)
        );
    }

    private String trimOrNull(String raw) {
        return (raw != null && !raw.isBlank()) ? raw.trim() : null;
    }

    private UserResponse toDto(AppUser u) {
        return new UserResponse(
                u.getId(),
                u.getUsername(),
                u.getFullName(),
                u.getEmail(),
                u.getRole(),
                u.getStatus(),
                u.getCreatedAt(),
                u.getUpdatedAt()
        );
    }
}
