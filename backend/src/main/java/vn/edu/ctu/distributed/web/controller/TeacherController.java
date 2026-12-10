package vn.edu.ctu.distributed.web.controller;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import vn.edu.ctu.distributed.common.ApiResponse;
import vn.edu.ctu.distributed.service.TeacherService;
import vn.edu.ctu.distributed.web.dto.TeacherDtos.CreateTeacherRequest;
import vn.edu.ctu.distributed.web.dto.TeacherDtos.TeacherListResponse;
import vn.edu.ctu.distributed.web.dto.TeacherDtos.TeacherResponse;

@RestController
@RequestMapping("/api/teachers")
public class TeacherController {

    private final TeacherService teacherService;

    public TeacherController(TeacherService teacherService) {
        this.teacherService = teacherService;
    }

    @GetMapping
    public ApiResponse<TeacherListResponse> listTeachers(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) Integer deptId) {
        return ApiResponse.ok(teacherService.listTeachers(q, deptId));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<TeacherResponse> createTeacher(@Valid @RequestBody CreateTeacherRequest req) {
        return ApiResponse.ok(teacherService.createTeacher(req));
    }
}
