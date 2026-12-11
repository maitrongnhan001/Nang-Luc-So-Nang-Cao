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
import vn.edu.ctu.distributed.service.GradeService;
import vn.edu.ctu.distributed.web.dto.GradeDtos.*;

import java.util.List;
import java.util.Map;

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
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String status
    ) {
        var res = gradeService.listCourses(semester, deptId, q, status);
        return ApiResponse.ok(res.data(), res.meta());
    }

    @PostMapping("/courses")
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<CourseResponse> createCourse(@Valid @RequestBody CreateCourseRequest req) {
        var res = gradeService.createCourse(req);
        return ApiResponse.ok(res.data(), res.meta());
    }

    @PutMapping("/courses/{courseId}")
    public ApiResponse<CourseResponse> updateCourse(
            @PathVariable String courseId,
            @Valid @RequestBody UpdateCourseRequest req
    ) {
        var res = gradeService.updateCourse(courseId, req);
        return ApiResponse.ok(res.data(), res.meta());
    }

    @PutMapping("/courses/{courseId}/grade-weights")
    public ApiResponse<CourseGradesResponse> updateCourseGradeWeights(
            @PathVariable String courseId,
            @Valid @RequestBody UpdateCourseWeightsRequest req
    ) {
        var res = gradeService.updateCourseGradeWeights(courseId, req);
        return ApiResponse.ok(res.data(), res.meta());
    }

    @PostMapping("/courses/{courseId}/register")
    public ApiResponse<Map<String, Object>> registerStudents(
            @PathVariable String courseId,
            @Valid @RequestBody RegisterStudentsRequest req
    ) {
        var res = gradeService.registerStudents(courseId, req);
        return ApiResponse.ok(res.data(), res.meta());
    }

    @DeleteMapping("/courses/{courseId}/register/{studentId}")
    public ApiResponse<Map<String, Object>> unregisterStudent(
            @PathVariable String courseId,
            @PathVariable String studentId,
            @RequestParam(required = false) String semester
    ) {
        var res = gradeService.unregisterStudent(courseId, studentId, semester);
        return ApiResponse.ok(res.data(), res.meta());
    }

    @PostMapping("/courses/{courseId}/cancel")
    public ApiResponse<Map<String, Object>> cancelCourse(
            @PathVariable String courseId,
            @RequestParam(required = false) String semester
    ) {
        var res = gradeService.cancelCourse(courseId, semester);
        return ApiResponse.ok(res.data(), res.meta());
    }

    @GetMapping("/courses/{courseId}/students")
    public ApiResponse<List<EnrolledStudentResponse>> getEnrolledStudents(
            @PathVariable String courseId,
            @RequestParam(required = false) String semester
    ) {
        var res = gradeService.getEnrolledStudents(courseId, semester);
        return ApiResponse.ok(res.data(), res.meta());
    }

    @GetMapping("/grades/course/{courseId}")
    public ApiResponse<CourseGradesResponse> getCourseGrades(
            @PathVariable String courseId,
            @RequestParam(required = false) String semester
    ) {
        var res = gradeService.getCourseGrades(courseId, semester);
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
