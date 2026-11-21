package vn.edu.ctu.distributed.web.controller;

import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import java.util.Map;
import vn.edu.ctu.distributed.common.ApiResponse;
import vn.edu.ctu.distributed.common.PagedResponse;
import vn.edu.ctu.distributed.service.ContractService;
import vn.edu.ctu.distributed.web.dto.ContractDtos.*;

import java.net.URI;

@RestController
@RequestMapping("/api/contracts")
public class ContractController {

    private final ContractService contractService;

    public ContractController(ContractService contractService) {
        this.contractService = contractService;
    }

    // Rule: /api/contracts/** MUST NOT include cache meta information
    @GetMapping("/calculate")
    public ApiResponse<Map<String, Object>> calculateTuition(
            @RequestParam String studentId,
            @RequestParam(required = false) String semester
    ) {
        return ApiResponse.ok(contractService.calculateTuition(studentId, semester));
    }

    @GetMapping("/{contractId}/courses")
    public ApiResponse<java.util.List<ContractCourseItem>> getContractCourses(@PathVariable Long contractId) {
        return ApiResponse.ok(contractService.getContractCourses(contractId));
    }

    @GetMapping("/summary")
    public ApiResponse<ContractSummaryResponse> getSummary(
            @RequestParam(required = false) String semester
    ) {
        return ApiResponse.ok(contractService.getSummary(semester));
    }

    @GetMapping
    public ApiResponse<PagedResponse<ContractResponse>> searchContracts(
            @RequestParam(required = false) String semester,
            @RequestParam(required = false) Integer deptId,
            @RequestParam(required = false) String paymentStatus,
            @RequestParam(required = false) String q,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size
    ) {
        return ApiResponse.ok(contractService.searchContracts(semester, deptId, paymentStatus, q, page, size));
    }

    @PostMapping
    public ResponseEntity<ApiResponse<ContractResponse>> createContract(
            @Valid @RequestBody CreateContractRequest request
    ) {
        ContractResponse created = contractService.createContract(request);
        return ResponseEntity
                .created(URI.create("/api/contracts/" + created.contractId()))
                .body(ApiResponse.ok(created));
    }

    @PatchMapping("/{contractId}/payment-status")
    public ApiResponse<ContractResponse> updatePaymentStatus(
            @PathVariable Long contractId,
            @Valid @RequestBody UpdateContractPaymentRequest request
    ) {
        return ApiResponse.ok(contractService.updatePaymentStatus(contractId, request));
    }

    @PutMapping("/{contractId}")
    public ApiResponse<ContractResponse> updateContract(
            @PathVariable Long contractId,
            @Valid @RequestBody UpdateContractRequest request
    ) {
        return ApiResponse.ok(contractService.updateContract(contractId, request));
    }
}
