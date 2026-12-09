package vn.edu.ctu.distributed.common;

import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Shared academic-calendar windows used by course scheduling and registration.
 *
 * HK1 year Y-(Y+1): 20/12/Y → 30/05/(Y+1)
 * HK2 year Y-(Y+1): 15/07/(Y+1) → 15/12/(Y+1)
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
            return new Window(LocalDate.of(startYear, 12, 20), LocalDate.of(startYear + 1, 5, 30));
        }
        return new Window(LocalDate.of(startYear + 1, 7, 15), LocalDate.of(startYear + 1, 12, 15));
    }

    public static LocalDate startOf(String semester) {
        Window window = windowOf(semester);
        return window == null ? null : window.start();
    }

    public static LocalDate endOf(String semester) {
        Window window = windowOf(semester);
        return window == null ? null : window.end();
    }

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
        boolean endOk = !endDate.isBefore(window.start()) && !endDate.isAfter(window.end());
        if (!startOk || !endOk) {
            throw new BusinessRuleException(
                    "Ngày bắt đầu và ngày kết thúc môn học phải nằm trong khoảng học kỳ ("
                            + window.viRangeLabel() + ")",
                    "Course start/end dates must fall inside the semester window ("
                            + window.start() + " .. " + window.end() + ")"
            );
        }
    }
}
