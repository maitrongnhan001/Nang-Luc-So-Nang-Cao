package vn.edu.ctu.distributed.web.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;

import java.time.Instant;

public final class ContractDtos {

    private ContractDtos() {}

    public record ContractSummaryResponse(
            long totalReceivable,
            long totalCollected,
            long totalDebt,
            long totalScholarship
    ) {}

    public record ContractResponse(
            Long contractId,
            String contractCode,
            String studentId,
            String fullName,
            Integer deptId,
            String deptName,
            String semester,
            Long tuitionAmount,
            Long scholarshipDeduction,
            Long paidAmount,
            Long amountDue,
            String paymentStatus,
            Instant contractDate,
            Instant updatedAt
    ) {}

    public record CreateContractRequest(
            @NotBlank(message = "studentId must not be blank")
            String studentId,
            @NotBlank(message = "semester must not be blank")
            String semester,
            @NotNull(message = "tuitionAmount is required")
            @Min(value = 0, message = "tuitionAmount must be >= 0")
            Long tuitionAmount,
            @Min(value = 0, message = "scholarshipDeduction must be >= 0")
            Long scholarshipDeduction,
            @Min(value = 0, message = "paidAmount must be >= 0")
            Long paidAmount
    ) {}

    public record UpdateContractPaymentRequest(
            @NotBlank(message = "paymentStatus is required")
            @Pattern(regexp = "PAID|PARTIAL|PENDING|OVERDUE", message = "paymentStatus must be PAID, PARTIAL, PENDING, or OVERDUE")
            String paymentStatus,
            @Min(value = 0, message = "paidAmount must be >= 0")
            Long paidAmount
    ) {}

    public record UpdateContractRequest(
            @NotBlank(message = "semester must not be blank")
            String semester,
            @NotNull(message = "tuitionAmount is required")
            @Min(value = 0, message = "tuitionAmount must be >= 0")
            Long tuitionAmount,
            @Min(value = 0, message = "scholarshipDeduction must be >= 0")
            Long scholarshipDeduction,
            @Min(value = 0, message = "paidAmount must be >= 0")
            Long paidAmount,
            @Pattern(regexp = "PAID|PARTIAL|PENDING|OVERDUE", message = "paymentStatus must be PAID, PARTIAL, PENDING, or OVERDUE")
            String paymentStatus
    ) {}
}
