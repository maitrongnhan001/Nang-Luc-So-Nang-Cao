package vn.edu.ctu.distributed.web.controller;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import vn.edu.ctu.distributed.common.ApiResponse;
import vn.edu.ctu.distributed.service.UserService;
import vn.edu.ctu.distributed.web.dto.UserDtos.CreateUserRequest;
import vn.edu.ctu.distributed.web.dto.UserDtos.UpdateUserRequest;
import vn.edu.ctu.distributed.web.dto.UserDtos.UserListResponse;
import vn.edu.ctu.distributed.web.dto.UserDtos.UserResponse;

import java.util.Map;

@RestController
@RequestMapping("/api/users")
public class UserController {

    private final UserService userService;

    public UserController(UserService userService) {
        this.userService = userService;
    }

    @GetMapping
    public ApiResponse<UserListResponse> listUsers(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String status
    ) {
        return ApiResponse.ok(userService.listUsers(q, status));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<UserResponse> createUser(@Valid @RequestBody CreateUserRequest req) {
        return ApiResponse.ok(userService.createUser(req));
    }

    @PutMapping("/{id}")
    public ApiResponse<UserResponse> updateUser(
            @PathVariable Long id,
            @Valid @RequestBody UpdateUserRequest req
    ) {
        return ApiResponse.ok(userService.updateUser(id, req));
    }

    @DeleteMapping("/{id}")
    public ApiResponse<Map<String, Object>> deleteUser(@PathVariable Long id) {
        return ApiResponse.ok(userService.deleteUser(id));
    }
}
