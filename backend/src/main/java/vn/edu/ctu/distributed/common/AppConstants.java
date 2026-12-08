package vn.edu.ctu.distributed.common;

/**
 * Common application constants across the system.
 */
public final class AppConstants {

    private AppConstants() {
        // Prevent instantiation
    }

    /**
     * Tuition fee per credit in VND. Default: 2,000,000 VND / credit.
     */
    public static final long TUITION_PRICE_PER_CREDIT = 2_000_000L;

    /**
     * Default credits if not specified on a course.
     */
    public static final int DEFAULT_COURSE_CREDITS = 3;

    /**
     * Minimum enrolled students required to avoid course auto-cancellation.
     */
    public static final int MIN_ENROLLED_STUDENTS_TO_START = 5;

    /**
     * Registration grace period in days after course start date.
     */
    public static final int REGISTRATION_GRACE_PERIOD_DAYS = 14;

    /**
     * Initial grade status for new course enrollments.
     */
    public static final String GRADE_STATUS_DRAFT = "DRAFT";

    /**
     * Finalized grade status once user enters/saves the grade.
     */
    public static final String GRADE_STATUS_SAVED = "SAVED";

    /**
     * Default midterm score weight percentage when not explicitly configured on a course.
     */
    public static final int DEFAULT_MIDTERM_WEIGHT = 40;

    /**
     * Default final score weight percentage when not explicitly configured on a course.
     */
    public static final int DEFAULT_FINAL_WEIGHT = 60;
}
