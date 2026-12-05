package vn.edu.ctu.distributed.web.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.List;

public final class SubjectDtos {

    private SubjectDtos() {}

    public record SubjectResponse(
            Long versionId,
            String subjectCode,
            String courseCode,
            String subjectName,
            Integer credits,
            Integer deptId,
            String deptName,
            Integer midtermWeight,
            Integer finalWeight,
            String description,
            Integer version,
            Boolean active,
            Instant createdAt
    ) {}

    public record SubjectListResponse(List<SubjectResponse> items) {}

    public record SubjectVersionHistoryResponse(
            String subjectCode,
            Integer currentVersion,
            List<SubjectResponse> versions
    ) {}

    public record CreateSubjectRequest(
            @NotBlank(message = "Mã môn học không được để trống")
            @Size(max = 20, message = "Mã môn học tối đa 20 ký tự")
            String subjectCode,
            @NotBlank(message = "Tên môn học không được để trống")
            @Size(max = 150, message = "Tên môn học tối đa 150 ký tự")
            String subjectName,
            @NotNull(message = "Số tín chỉ là bắt buộc")
            @Min(value = 1, message = "Số tín chỉ phải ít nhất là 1")
            @Max(value = 10, message = "Số tín chỉ tối đa là 10")
            Integer credits,
            @NotNull(message = "Khoa là bắt buộc")
            Integer deptId,
            @Min(value = 0, message = "Tỉ lệ điểm giữa kỳ không được âm")
            @Max(value = 60, message = "Tỉ lệ điểm giữa kỳ không được vượt quá 60%")
            Integer midtermWeight,
            @Min(value = 40, message = "Tỉ lệ điểm cuối kỳ không được dưới 40%")
            @Max(value = 100, message = "Tỉ lệ điểm cuối kỳ không được vượt quá 100%")
            Integer finalWeight,
            String description
    ) {}

    public record UpdateSubjectRequest(
            @Size(max = 20, message = "Mã học phần mới tối đa 20 ký tự")
            String newCourseCode,
            @NotBlank(message = "Tên môn học không được để trống")
            @Size(max = 150, message = "Tên môn học tối đa 150 ký tự")
            String subjectName,
            @NotNull(message = "Số tín chỉ là bắt buộc")
            @Min(value = 1, message = "Số tín chỉ phải ít nhất là 1")
            @Max(value = 10, message = "Số tín chỉ tối đa là 10")
            Integer credits,
            @NotNull(message = "Khoa là bắt buộc")
            Integer deptId,
            @Min(value = 0, message = "Tỉ lệ điểm giữa kỳ không được âm")
            @Max(value = 60, message = "Tỉ lệ điểm giữa kỳ không được vượt quá 60%")
            Integer midtermWeight,
            @Min(value = 40, message = "Tỉ lệ điểm cuối kỳ không được dưới 40%")
            @Max(value = 100, message = "Tỉ lệ điểm cuối kỳ không được vượt quá 100%")
            Integer finalWeight,
            String description
    ) {}
}
