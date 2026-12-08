package vn.edu.ctu.distributed.domain;

import jakarta.persistence.*;
import java.io.Serializable;
import java.time.LocalDate;
import java.util.Objects;

/** Registration dates and lifecycle belong to one course in one academic term. */
@Entity
@Table(name = "hoc_ky_hoc_phan")
@IdClass(CourseOffering.Key.class)
public class CourseOffering {
    @Id
    @Column(name = "id_hoc_ky")
    private Integer semesterId;
    @Id
    @Column(name = "ma_hoc_phan")
    private String courseId;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "ma_hoc_phan", insertable = false, updatable = false)
    private Course course;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "id_hoc_ky", insertable = false, updatable = false)
    private AcademicSemester academicSemester;

    @Column(name = "ngay_bat_dau_dang_ky")
    private LocalDate registrationStartDate;
    @Column(name = "ngay_bat_dau")
    private LocalDate startDate;
    @Column(name = "ngay_ket_thuc")
    private LocalDate endDate;
    @Column(name = "ngay_huy")
    private LocalDate cancelledDate;
    @Column(name = "trang_thai", length = 20)
    private String status = "REGISTRATION";

    public String getSemesterCode() { return academicSemester == null ? null : academicSemester.getSemesterCode(); }
    public LocalDate getRegistrationStartDate() { return registrationStartDate; }
    public void setRegistrationStartDate(LocalDate value) { registrationStartDate = value; }
    public LocalDate getStartDate() { return startDate; }
    public void setStartDate(LocalDate value) { startDate = value; }
    public LocalDate getEndDate() { return endDate; }
    public void setEndDate(LocalDate value) { endDate = value; }
    public LocalDate getCancelledDate() { return cancelledDate; }
    public void setCancelledDate(LocalDate value) { cancelledDate = value; }
    public String getStatus() { return status; }
    public void setStatus(String value) { status = value; }

    public static class Key implements Serializable {
        private Integer semesterId;
        private String courseId;
        public Key() {}
        public Key(Integer semesterId, String courseId) { this.semesterId = semesterId; this.courseId = courseId; }
        @Override public boolean equals(Object other) {
            return other instanceof Key key && Objects.equals(semesterId, key.semesterId) && Objects.equals(courseId, key.courseId);
        }
        @Override public int hashCode() { return Objects.hash(semesterId, courseId); }
    }
}
