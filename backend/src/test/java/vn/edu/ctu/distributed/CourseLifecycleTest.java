package vn.edu.ctu.distributed;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import vn.edu.ctu.distributed.domain.Course;
import java.time.LocalDate;
import static org.junit.jupiter.api.Assertions.*;

class CourseLifecycleTest {
    private static final LocalDate TODAY = LocalDate.of(2026, 12, 7);

    private Course course() {
        Course course = new Course();
        course.setSemester("2026 - 2027 HK1");
        course.setStatus("STARTED");
        course.setLecturerName("QA lecturer");
        course.setEnrolledCount(10);
        course.setStartDate(TODAY.minusMonths(2));
        return course;
    }

    @ParameterizedTest
    @CsvSource({"0,0,true", "1,0,true", "1,4,false", "30,10,true"})
    void endDateTakesPriorityOverAutomaticCancellation(int daysPastEnd, int students, boolean missingLecturer) {
        Course course = course();
        course.setEndDate(TODAY.minusDays(daysPastEnd));
        course.setEnrolledCount(students);
        if (missingLecturer) course.setLecturerName(null);
        assertEquals("COMPLETED", course.computeStatus(TODAY));
        assertFalse(course.canRegister(TODAY));
    }

    @Test void tooFewStudentsCanStillCancelBeforeTheEndDate() {
        Course course = course();
        course.setEndDate(TODAY.plusDays(1));
        course.setEnrolledCount(4);
        assertEquals("CANCELLED", course.computeStatus(TODAY));
    }

    @Test void activeCourseIsStartedBeforeItsEndDate() {
        Course course = course();
        course.setEndDate(TODAY.plusDays(1));
        assertEquals("STARTED", course.computeStatus(TODAY));
    }

    @Test void aPreviouslyCancelledCourseDoesNotBecomeCompleted() {
        Course course = course();
        course.setStatus("CANCELLED");
        course.setEndDate(TODAY.minusDays(1));
        assertEquals("CANCELLED", course.computeStatus(TODAY));
    }

    @Test void missingStartDateDoesNotAllowRegistrationAfterTheEndDate() {
        Course course = course();
        course.setStatus("REGISTRATION");
        course.setStartDate(null);
        course.setEndDate(TODAY.minusDays(1));
        assertFalse(course.canRegister(TODAY));
    }
}
