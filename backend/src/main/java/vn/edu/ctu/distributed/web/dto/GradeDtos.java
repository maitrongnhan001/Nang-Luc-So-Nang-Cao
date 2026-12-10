package vn.edu.ctu.distributed.web.dto;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public final class GradeDtos {

    private GradeDtos() {}

    public record CourseResponse(
            String courseId,
            String courseName,
            Integer credits,
            String semester,
            String lecturerName,
            Integer deptId,
            String deptName,
            Integer enrolledCount,
            LocalDate registrationStartDate,
            LocalDate startDate,
            LocalDate endDate,
            LocalDate cancelledDate,
            String status,
            Boolean canRegister,
            Integer midtermWeight,
            Integer finalWeight
    ) {}

    public record CourseListResponse(List<CourseResponse> items) {}

    public record CreateCourseRequest(
            String courseId,
            @NotBlank(message = "Tên học phần không được để trống")
            String courseName,
            @NotNull(message = "Số tín chỉ là bắt buộc")
            @Min(value = 1, message = "Số tín chỉ phải ít nhất là 1")
            Integer credits,
            @NotBlank(message = "Học kỳ là bắt buộc")
            String semester,
            @NotNull(message = "Khoa là bắt buộc")
            Integer deptId,
            String lecturerName,
            // Ignored if present: registration opens on semester start (SemesterCalendar).
            LocalDate registrationStartDate,
            @NotNull(message = "Ngày bắt đầu học phần là bắt buộc")
            LocalDate startDate,
            @NotNull(message = "Ngày kết thúc học phần là bắt buộc")
            LocalDate endDate,
            @Min(value = 0, message = "Tỉ lệ điểm giữa kỳ không được âm")
            @Max(value = 100, message = "Tỉ lệ điểm giữa kỳ không được vượt quá 100%")
            Integer midtermWeight,
            @Min(value = 0, message = "Tỉ lệ điểm cuối kỳ không được âm")
            @Max(value = 100, message = "Tỉ lệ điểm cuối kỳ không được vượt quá 100%")
            Integer finalWeight,
            Boolean reuseExistingCourse
    ) {}

    public record UpdateCourseRequest(
            String newCourseId,
            @NotBlank(message = "Tên học phần không được để trống")
            String courseName,
            @NotNull(message = "Số tín chỉ là bắt buộc")
            @Min(value = 1, message = "Số tín chỉ phải ít nhất là 1")
            Integer credits,
            String lecturerName,
            // Ignored if present: registration opens on semester start (SemesterCalendar).
            LocalDate registrationStartDate,
            @NotNull(message = "Ngày bắt đầu học phần là bắt buộc")
            LocalDate startDate,
            @NotNull(message = "Ngày kết thúc học phần là bắt buộc")
            LocalDate endDate,
            @Min(value = 0, message = "Tỉ lệ điểm giữa kỳ không được âm")
            @Max(value = 100, message = "Tỉ lệ điểm giữa kỳ không được vượt quá 100%")
            Integer midtermWeight,
            @Min(value = 0, message = "Tỉ lệ điểm cuối kỳ không được âm")
            @Max(value = 100, message = "Tỉ lệ điểm cuối kỳ không được vượt quá 100%")
            Integer finalWeight
    ) {}

    public record UpdateCourseWeightsRequest(
            @NotNull(message = "Tỉ lệ điểm giữa kỳ là bắt buộc")
            @Min(value = 0, message = "Tỉ lệ điểm giữa kỳ không được âm")
            @Max(value = 100, message = "Tỉ lệ điểm giữa kỳ không được vượt quá 100%")
            Integer midtermWeight,
            @NotNull(message = "Tỉ lệ điểm cuối kỳ là bắt buộc")
            @Min(value = 0, message = "Tỉ lệ điểm cuối kỳ không được âm")
            @Max(value = 100, message = "Tỉ lệ điểm cuối kỳ không được vượt quá 100%")
            Integer finalWeight,
            /** Optional: target semester offering. Falls back to course operational semester. */
            String semester
    ) {}

    public record RegisterStudentsRequest(
            @NotEmpty(message = "Danh sách sinh viên không được rỗng")
            List<String> studentIds,
            /** Optional: semester offering to register into. Falls back to course operational semester. */
            String semester
    ) {}

    public record EnrolledStudentResponse(
            Long enrollmentId,
            String studentId,
            String fullName,
            LocalDate dob,
            String deptName,
            String academicStatus
    ) {}

    public record GradeEntryResponse(
            Long enrollmentId,
            String studentId,
            String fullName,
            String courseId,
            String courseName,
            Integer credits,
            String semester,
            BigDecimal midtermScore,
            BigDecimal finalScore,
            BigDecimal totalScore,
            String letterGrade,
            String academicRank,
            String gradeStatus,
            Integer midtermWeight,
            Integer finalWeight
    ) {}

    public record CourseGradesResponse(
            String courseId,
            String courseName,
            Integer credits,
            String semester,
            String lecturerName,
            Integer midtermWeight,
            Integer finalWeight,
            List<GradeEntryResponse> items
    ) {}

    public record SemesterTranscriptItem(
            String semester,
            List<GradeEntryResponse> courses
    ) {}

    public record TranscriptResponse(
            String studentId,
            String fullName,
            BigDecimal gpa,
            List<SemesterTranscriptItem> semesters
    ) {}

    public record UpdateGradeRequest(
            @NotNull(message = "Điểm giữa kỳ là bắt buộc")
            @DecimalMin(value = "0.0", message = "Điểm giữa kỳ phải từ 0.0 đến 10.0")
            @DecimalMax(value = "10.0", message = "Điểm giữa kỳ phải từ 0.0 đến 10.0")
            BigDecimal midtermScore,
            @NotNull(message = "Điểm cuối kỳ là bắt buộc")
            @DecimalMin(value = "0.0", message = "Điểm cuối kỳ phải từ 0.0 đến 10.0")
            @DecimalMax(value = "10.0", message = "Điểm cuối kỳ phải từ 0.0 đến 10.0")
            BigDecimal finalScore,
            @Pattern(regexp = "SAVED|DRAFT", message = "Trạng thái điểm phải là SAVED hoặc DRAFT")
            String gradeStatus
    ) {}

    public record UpdatedGradeResponse(
            Long enrollmentId,
            String studentId,
            String fullName,
            String courseId,
            String courseName,
            String semester,
            BigDecimal midtermScore,
            BigDecimal finalScore,
            BigDecimal totalScore,
            String letterGrade,
            String academicRank,
            String gradeStatus,
            Integer midtermWeight,
            Integer finalWeight,
            BigDecimal studentGpa,
            boolean cacheInvalidated
    ) {}
}
