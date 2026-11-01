package vn.edu.ctu.distributed.web.controller;

import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import vn.edu.ctu.distributed.common.ApiResponse;
import vn.edu.ctu.distributed.service.GradeService;
import vn.edu.ctu.distributed.web.dto.GradeDtos.*;

@RestController
@RequestMapping("/api")
public class GradeController {

    private final GradeService gradeService;

    public GradeController(GradeService gradeService) {
        this.gradeService = gradeService;
    }

    @GetMapping("/courses")
    public ApiResponse<CourseListResponse> listCourses(
            @RequestParam(required = false) String semester,
            @RequestParam(required = false) Integer deptId,
            @RequestParam(required = false) String q
    ) {
        var res = gradeService.listCourses(semester, deptId, q);
        return ApiResponse.ok(res.data(), res.meta());
    }

    @GetMapping("/grades/course/{courseId}")
    public ApiResponse<CourseGradesResponse> getCourseGrades(@PathVariable String courseId) {
        var res = gradeService.getCourseGrades(courseId);
        return ApiResponse.ok(res.data(), res.meta());
    }

    @GetMapping("/grades/{studentId}/transcript")
    public ApiResponse<TranscriptResponse> getStudentTranscript(@PathVariable String studentId) {
        var res = gradeService.getStudentTranscript(studentId);
        return ApiResponse.ok(res.data(), res.meta());
    }

    @PutMapping("/grades/{enrollmentId}")
    public ApiResponse<UpdatedGradeResponse> updateGrade(
            @PathVariable Long enrollmentId,
            @Valid @RequestBody UpdateGradeRequest request
    ) {
        var res = gradeService.updateGrade(enrollmentId, request);
        return ApiResponse.ok(res.data(), res.meta());
    }
}
