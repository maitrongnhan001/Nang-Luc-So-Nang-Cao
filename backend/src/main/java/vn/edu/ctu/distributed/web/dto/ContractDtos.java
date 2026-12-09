package vn.edu.ctu.distributed.web.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;

import java.time.Instant;
import java.time.LocalDate;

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
            LocalDate dueDate,
            Instant contractDate,
            Instant updatedAt
    ) {}

    public record CreateContractRequest(
            @NotBlank(message = "Mã sinh viên không được để trống")
            String studentId,
            @NotBlank(message = "Học kỳ không được để trống")
            String semester,
            @NotNull(message = "Học phí là bắt buộc")
            @Min(value = 0, message = "Học phí phải lớn hơn hoặc bằng 0")
            Long tuitionAmount,
            @Min(value = 0, message = "Số tiền miễn giảm học bổng phải lớn hơn hoặc bằng 0")
            Long scholarshipDeduction,
            @Min(value = 0, message = "Số tiền đã nộp phải lớn hơn hoặc bằng 0")
            Long paidAmount
    ) {}

    public record UpdateContractPaymentRequest(
            @NotBlank(message = "Trạng thái thanh toán không được để trống")
            @Pattern(regexp = "PAID|PARTIAL|PENDING|OVERDUE", message = "Trạng thái thanh toán không hợp lệ")
            String paymentStatus,
            @Min(value = 0, message = "Số tiền đã nộp phải lớn hơn hoặc bằng 0")
            Long paidAmount
    ) {}

    public record UpdateContractRequest(
            @NotBlank(message = "Học kỳ không được để trống")
            String semester,
            @NotNull(message = "Học phí là bắt buộc")
            @Min(value = 0, message = "Học phí phải lớn hơn hoặc bằng 0")
            Long tuitionAmount,
            @Min(value = 0, message = "Số tiền miễn giảm học bổng phải lớn hơn hoặc bằng 0")
            Long scholarshipDeduction,
            @Min(value = 0, message = "Số tiền đã nộp phải lớn hơn hoặc bằng 0")
            Long paidAmount,
            @Pattern(regexp = "PAID|PARTIAL|PENDING|OVERDUE", message = "Trạng thái thanh toán không hợp lệ")
            String paymentStatus
    ) {}

    public record ContractCourseItem(
            String courseId,
            String courseName,
            int credits,
            long pricePerCredit,
            long totalAmount
    ) {}
}
