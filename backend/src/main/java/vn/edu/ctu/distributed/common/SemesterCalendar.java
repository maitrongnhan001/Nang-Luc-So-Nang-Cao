package vn.edu.ctu.distributed.common;

import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Academic year label "Y - (Y+1)" runs entirely inside calendar year Y.
 *
 * HK1: 15/01/Y → 30/05/Y
 * HK2: 15/06/Y → 15/12/Y
 *
 * Registration opens on the semester start date (no separate registration column).
 */
public final class SemesterCalendar {

    private static final Pattern SEMESTER_PATTERN = Pattern.compile(
            "^\\s*(\\d{4})\\s*-\\s*(\\d{4})\\s+(HK[12])\\s*$",
            Pattern.CASE_INSENSITIVE
    );
    private static final DateTimeFormatter VI_DATE = DateTimeFormatter.ofPattern("dd/MM/yyyy");

    private SemesterCalendar() {}

    public record Window(LocalDate start, LocalDate end) {
        public String viRangeLabel() {
            return "từ " + start.format(VI_DATE) + " đến " + end.format(VI_DATE);
        }
    }

    public static Window windowOf(String semester) {
        if (semester == null || semester.isBlank()) {
            return null;
        }
        Matcher matcher = SEMESTER_PATTERN.matcher(semester.trim());
        if (!matcher.matches()) {
            return null;
        }
        int startYear = Integer.parseInt(matcher.group(1));
        String hk = matcher.group(3).toUpperCase(Locale.ROOT);
        if ("HK1".equals(hk)) {
            return new Window(LocalDate.of(startYear, 1, 15), LocalDate.of(startYear, 5, 30));
        }
        return new Window(LocalDate.of(startYear, 6, 15), LocalDate.of(startYear, 12, 15));
    }

    public static LocalDate startOf(String semester) {
        Window window = windowOf(semester);
        return window == null ? null : window.start();
    }

    public static LocalDate endOf(String semester) {
        Window window = windowOf(semester);
        return window == null ? null : window.end();
    }

    /**
     * Only the course start date must fall inside the semester window.
     * End date may spill into the next calendar year (still must be after start).
     */
    public static void requireCourseDatesInsideSemester(String semester, LocalDate startDate, LocalDate endDate) {
        Window window = windowOf(semester);
        if (window == null) {
            throw new BusinessRuleException(
                    "Mã học kỳ không hợp lệ: " + semester,
                    "Invalid semester code: " + semester
            );
        }
        if (startDate == null || endDate == null) {
            throw new BusinessRuleException(
                    "Ngày bắt đầu và ngày kết thúc học phần là bắt buộc",
                    "Course start and end dates are required"
            );
        }
        boolean startOk = !startDate.isBefore(window.start()) && !startDate.isAfter(window.end());
        if (!startOk) {
            throw new BusinessRuleException(
                    "Ngày bắt đầu môn học phải nằm trong khoảng học kỳ ("
                            + window.viRangeLabel() + "). Ngày kết thúc có thể lấn sang năm sau.",
                    "Course start date must fall inside the semester window ("
                            + window.start() + " .. " + window.end() + "); end date may spill past the semester end"
            );
        }
        if (endDate.isBefore(startDate)) {
            throw new BusinessRuleException(
                    "Ngày kết thúc môn học không được trước ngày bắt đầu",
                    "Course end date cannot be before start date"
            );
        }
    }
}
