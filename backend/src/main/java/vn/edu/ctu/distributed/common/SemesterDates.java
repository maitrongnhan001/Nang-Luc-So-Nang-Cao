package vn.edu.ctu.distributed.common;

import java.time.LocalDate;
import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Shared academic-semester calendar conventions used by course offerings and tuition deadlines.
 * Matches frontend defaults in App.tsx availableCourseSemesters.
 *
 * HK1 of year Y - (Y+1): start = Dec 20 Y, end = May 30 (Y+1)
 * HK2 of year Y - (Y+1): start = Jul 15 (Y+1), end = Dec 15 (Y+1)
 * Registration start = course/semester start minus 1 month.
 */
public final class SemesterDates {

    private static final Pattern SEMESTER_PATTERN = Pattern.compile(
            "^\\s*(\\d{4})\\s*-\\s*(\\d{4})\\s+(HK[12])\\s*$",
            Pattern.CASE_INSENSITIVE
    );

    private SemesterDates() {}

    public record Range(LocalDate registrationStart, LocalDate start, LocalDate end) {}

    public static Range resolve(String semester) {
        if (semester == null || semester.isBlank()) {
            return null;
        }
        Matcher matcher = SEMESTER_PATTERN.matcher(semester.trim());
        if (!matcher.matches()) {
            return null;
        }
        int startYear = Integer.parseInt(matcher.group(1));
        String hk = matcher.group(3).toUpperCase(Locale.ROOT);
        LocalDate start;
        LocalDate end;
        if ("HK1".equals(hk)) {
            start = LocalDate.of(startYear, 12, 20);
            end = LocalDate.of(startYear + 1, 5, 30);
        } else {
            start = LocalDate.of(startYear + 1, 7, 15);
            end = LocalDate.of(startYear + 1, 12, 15);
        }
        return new Range(start.minusMonths(1), start, end);
    }

    public static LocalDate endOfSemester(String semester) {
        Range range = resolve(semester);
        return range != null ? range.end() : null;
    }
}
