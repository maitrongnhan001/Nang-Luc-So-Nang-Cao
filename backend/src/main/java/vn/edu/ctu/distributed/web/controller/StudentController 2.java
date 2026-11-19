package vn.edu.ctu.distributed.web.controller;

import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import vn.edu.ctu.distributed.common.ApiMeta;
import vn.edu.ctu.distributed.common.ApiResponse;
import vn.edu.ctu.distributed.common.PagedResponse;
import vn.edu.ctu.distributed.config.ClusterNodeProperties;
import vn.edu.ctu.distributed.service.StudentService;
import vn.edu.ctu.distributed.web.dto.StudentDtos.*;

import java.net.URI;

@RestController
@RequestMapping("/api")
public class StudentController {

    private final StudentService studentService;
    private final ClusterNodeProperties props;

    public StudentController(StudentService studentService, ClusterNodeProperties props) {
        this.studentService = studentService;
        this.props = props;
    }

    @GetMapping("/departments")
    public ApiResponse<DepartmentListResponse> listDepartments() {
        long start = System.nanoTime();
        DepartmentListResponse data = studentService.listDepartments();
        return ApiResponse.ok(data, ApiMeta.of("YUGABYTE", start, props.getNodeId()));
    }

    @GetMapping("/students/summary")
    public ApiResponse<StudentSummaryResponse> getSummary() {
        long start = System.nanoTime();
        StudentSummaryResponse data = studentService.getSummary();
        return ApiResponse.ok(data, ApiMeta.of("YUGABYTE", start, props.getNodeId()));
    }

    @GetMapping("/students")
    public ApiResponse<PagedResponse<StudentResponse>> searchStudents(
            @RequestParam(required = false) Integer deptId,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String q,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size
    ) {
        long start = System.nanoTime();
        PagedResponse<StudentResponse> data = studentService.searchStudents(deptId, status, q, page, size);
        return ApiResponse.ok(data, ApiMeta.of("YUGABYTE", start, props.getNodeId()));
    }

    @GetMapping("/students/next-id")
    public ApiResponse<NextStudentIdResponse> getNextStudentId() {
        long start = System.nanoTime();
        String nextId = studentService.generateNextStudentId();
        return ApiResponse.ok(new NextStudentIdResponse(nextId), ApiMeta.of("YUGABYTE", start, props.getNodeId()));
    }

    @GetMapping("/students/{studentId}")
    public ApiResponse<StudentResponse> getStudent(@PathVariable String studentId) {
        long start = System.nanoTime();
        StudentResponse data = studentService.getStudent(studentId);
        return ApiResponse.ok(data, ApiMeta.of("YUGABYTE", start, props.getNodeId()));
    }

    @PostMapping("/students")
    public ResponseEntity<ApiResponse<StudentResponse>> createStudent(
            @Valid @RequestBody CreateStudentRequest request
    ) {
        long start = System.nanoTime();
        StudentResponse created = studentService.createStudent(request);
        return ResponseEntity
                .created(URI.create("/api/students/" + created.studentId()))
                .body(ApiResponse.ok(created, ApiMeta.of("YUGABYTE", start, props.getNodeId())));
    }

    @PutMapping("/students/{studentId}")
    public ApiResponse<StudentResponse> updateStudent(
            @PathVariable String studentId,
            @Valid @RequestBody UpdateStudentRequest request
    ) {
        long start = System.nanoTime();
        StudentResponse updated = studentService.updateStudent(studentId, request);
        return ApiResponse.ok(updated, ApiMeta.of("YUGABYTE", start, props.getNodeId()));
    }

    @DeleteMapping("/students/{studentId}")
    public ResponseEntity<Void> deleteStudent(@PathVariable String studentId) {
        studentService.deleteStudent(studentId);
        return ResponseEntity.noContent().build();
    }
}
