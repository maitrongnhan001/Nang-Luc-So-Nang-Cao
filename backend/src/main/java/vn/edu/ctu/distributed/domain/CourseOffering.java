package vn.edu.ctu.distributed.domain;

import jakarta.persistence.*;
import java.io.Serializable;
import java.time.LocalDate;
import java.util.Objects;

/**
 * One opening of a catalog course in a term, distinguished by lecturer.
 * Primary key: (id_hoc_ky, id_giang_vien, ma_hoc_phan).
 */
@Entity
@Table(name = "hoc_ky_hoc_phan")
@IdClass(CourseOffering.Key.class)
public class CourseOffering {

    @Id
    @Column(name = "id_hoc_ky")
    private Integer semesterId;

    @Id
    @Column(name = "id_giang_vien")
    private Long teacherId;

    @Id
    @Column(name = "ma_hoc_phan")
    private String courseId;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "ma_hoc_phan", insertable = false, updatable = false)
    private Course course;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "id_hoc_ky", insertable = false, updatable = false)
    private AcademicSemester academicSemester;

    @Column(name = "giang_vien", length = 120)
    private String lecturerName;

    @Column(name = "ngay_bat_dau")
    private LocalDate startDate;
    @Column(name = "ngay_ket_thuc")
    private LocalDate endDate;
    @Column(name = "ngay_huy")
    private LocalDate cancelledDate;
    @Column(name = "trang_thai", length = 20)
    private String status = "REGISTRATION";

    public Integer getSemesterId() { return semesterId; }
    public void setSemesterId(Integer semesterId) { this.semesterId = semesterId; }
    public Long getTeacherId() { return teacherId; }
    public void setTeacherId(Long teacherId) { this.teacherId = teacherId; }
    public String getCourseId() { return courseId; }
    public void setCourseId(String courseId) { this.courseId = courseId; }
    public String getLecturerName() { return lecturerName; }
    public void setLecturerName(String lecturerName) { this.lecturerName = lecturerName; }
    public String getSemesterCode() { return academicSemester == null ? null : academicSemester.getSemesterCode(); }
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
        private Long teacherId;
        private String courseId;

        public Key() {}

        public Key(Integer semesterId, Long teacherId, String courseId) {
            this.semesterId = semesterId;
            this.teacherId = teacherId;
            this.courseId = courseId;
        }

        @Override
        public boolean equals(Object other) {
            return other instanceof Key key
                    && Objects.equals(semesterId, key.semesterId)
                    && Objects.equals(teacherId, key.teacherId)
                    && Objects.equals(courseId, key.courseId);
        }

        @Override
        public int hashCode() {
            return Objects.hash(semesterId, teacherId, courseId);
        }
    }
}
