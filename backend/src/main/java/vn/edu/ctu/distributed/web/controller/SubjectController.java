package vn.edu.ctu.distributed.web.controller;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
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
import vn.edu.ctu.distributed.service.SubjectService;
import vn.edu.ctu.distributed.web.dto.SubjectDtos.CreateSubjectRequest;
import vn.edu.ctu.distributed.web.dto.SubjectDtos.SubjectListResponse;
import vn.edu.ctu.distributed.web.dto.SubjectDtos.SubjectResponse;
import vn.edu.ctu.distributed.web.dto.SubjectDtos.SubjectVersionHistoryResponse;
import vn.edu.ctu.distributed.web.dto.SubjectDtos.UpdateSubjectRequest;

@RestController
@RequestMapping("/api/subjects")
public class SubjectController {

    private final SubjectService subjectService;

    public SubjectController(SubjectService subjectService) {
        this.subjectService = subjectService;
    }

    @GetMapping
    public ApiResponse<SubjectListResponse> listActiveSubjects(
            @RequestParam(required = false) Integer deptId,
            @RequestParam(required = false) String q
    ) {
        return ApiResponse.ok(subjectService.listActiveSubjects(deptId, q));
    }

    @GetMapping("/{subjectCode}/versions")
    public ApiResponse<SubjectVersionHistoryResponse> getSubjectVersions(@PathVariable String subjectCode) {
        return ApiResponse.ok(subjectService.getSubjectVersions(subjectCode));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<SubjectResponse> createSubject(@Valid @RequestBody CreateSubjectRequest req) {
        return ApiResponse.ok(subjectService.createSubject(req));
    }

    @PutMapping("/{subjectCode}")
    public ApiResponse<SubjectResponse> updateSubject(
            @PathVariable String subjectCode,
            @Valid @RequestBody UpdateSubjectRequest req
    ) {
        return ApiResponse.ok(subjectService.updateSubject(subjectCode, req));
    }
}
