package vn.edu.ctu.distributed.web.dto;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;

import java.math.BigDecimal;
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
            Integer enrolledCount
    ) {}

    public record CourseListResponse(List<CourseResponse> items) {}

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
            String gradeStatus
    ) {}

    public record CourseGradesResponse(
            String courseId,
            String courseName,
            Integer credits,
            String semester,
            String lecturerName,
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
            @NotNull(message = "midtermScore is required")
            @DecimalMin(value = "0.0", message = "midtermScore must be >= 0")
            @DecimalMax(value = "10.0", message = "midtermScore must be <= 10")
            BigDecimal midtermScore,
            @NotNull(message = "finalScore is required")
            @DecimalMin(value = "0.0", message = "finalScore must be >= 0")
            @DecimalMax(value = "10.0", message = "finalScore must be <= 10")
            BigDecimal finalScore,
            @Pattern(regexp = "SAVED|DRAFT", message = "gradeStatus must be SAVED or DRAFT")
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
            BigDecimal studentGpa,
            boolean cacheInvalidated
    ) {}
}
