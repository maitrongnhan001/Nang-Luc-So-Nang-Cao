package vn.edu.ctu.distributed.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.Transient;

import java.time.LocalDate;

@Entity
@Table(name = "hoc_phan")
public class Course {

    @Id
    @Column(name = "ma_hoc_phan", length = 20)
    private String courseId;

    @Column(name = "ten_hoc_phan", nullable = false, length = 150)
    private String courseName;

    @Column(name = "so_tin_chi", nullable = false)
    private Integer credits;

    @Column(name = "hoc_ky", nullable = false, length = 30)
    private String semester;

    @Column(name = "ten_giang_vien", length = 120)
    private String lecturerName;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "id_khoa")
    private Department department;

    @Column(name = "so_luong_dang_ky", nullable = false)
    private Integer enrolledCount = 0;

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

    @Transient
    private Integer midtermWeight = 40;

    @Transient
    private Integer finalWeight = 60;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "subject_version_id")
    private SubjectVersion subjectVersion;

    public String getCourseId() {
        return courseId;
    }

    public void setCourseId(String courseId) {
        this.courseId = courseId;
    }

    public String getCourseName() {
        return courseName;
    }

    public void setCourseName(String courseName) {
        this.courseName = courseName;
    }

    public Integer getCredits() {
        return credits;
    }

    public void setCredits(Integer credits) {
        this.credits = credits;
    }

    public String getSemester() {
        return semester;
    }

    public void setSemester(String semester) {
        this.semester = semester;
    }

    public String getLecturerName() {
        return lecturerName;
    }

    public void setLecturerName(String lecturerName) {
        this.lecturerName = lecturerName;
    }

    public Department getDepartment() {
        return department;
    }

    public void setDepartment(Department department) {
        this.department = department;
    }

    public Integer getEnrolledCount() {
        return enrolledCount;
    }

    public void setEnrolledCount(Integer enrolledCount) {
        this.enrolledCount = enrolledCount;
    }

    public LocalDate getRegistrationStartDate() {
        return registrationStartDate;
    }

    public void setRegistrationStartDate(LocalDate registrationStartDate) {
        this.registrationStartDate = registrationStartDate;
    }

    public LocalDate getStartDate() {
        return startDate;
    }

    public void setStartDate(LocalDate startDate) {
        this.startDate = startDate;
    }

    public LocalDate getEndDate() {
        return endDate;
    }

    public void setEndDate(LocalDate endDate) {
        this.endDate = endDate;
    }

    public LocalDate getCancelledDate() {
        return cancelledDate;
    }

    public void setCancelledDate(LocalDate cancelledDate) {
        this.cancelledDate = cancelledDate;
    }

    public String getStatus() {
        return status;
    }

    public void setStatus(String status) {
        this.status = status;
    }

    public Integer getMidtermWeight() {
        return midtermWeight != null ? midtermWeight : 40;
    }

    public void setMidtermWeight(Integer midtermWeight) {
        this.midtermWeight = midtermWeight;
    }

    public Integer getFinalWeight() {
        return finalWeight != null ? finalWeight : 60;
    }

    public void setFinalWeight(Integer finalWeight) {
        this.finalWeight = finalWeight;
    }

    public SubjectVersion getSubjectVersion() {
        return subjectVersion;
    }

    public void setSubjectVersion(SubjectVersion subjectVersion) {
        this.subjectVersion = subjectVersion;
    }

    public boolean canRegister(LocalDate now) {
        if ("CANCELLED".equalsIgnoreCase(status) || "COMPLETED".equalsIgnoreCase(status)) {
            return false;
        }
        boolean hasNoLecturer = lecturerName == null || lecturerName.isBlank() || "Chưa phân công".equalsIgnoreCase(lecturerName.trim());
        if (startDate != null && !now.isBefore(startDate) && hasNoLecturer) {
            return false;
        }
        if (registrationStartDate != null && now.isBefore(registrationStartDate)) {
            return false;
        }
        if (startDate != null && now.isAfter(startDate.plusDays(14))) {
            return false;
        }
        return true;
    }

    public String computeStatus(LocalDate now) {
        if ("CANCELLED".equalsIgnoreCase(status)) {
            return "CANCELLED";
        }
        // Auto-cancel condition 1: If course reaches start date with no lecturer assigned
        boolean hasNoLecturer = lecturerName == null || lecturerName.isBlank() || "Chưa phân công".equalsIgnoreCase(lecturerName.trim());
        if (startDate != null && !now.isBefore(startDate) && hasNoLecturer) {
            return "CANCELLED";
        }
        // Auto-cancel condition 2: if more than 2 weeks past start date and fewer than 5 students enrolled
        if (startDate != null && now.isAfter(startDate.plusDays(14))) {
            if (enrolledCount == null || enrolledCount < 5) {
                return "CANCELLED";
            }
        }
        if (endDate != null && !now.isBefore(endDate)) {
            return "COMPLETED";
        }
        if (startDate != null && !now.isBefore(startDate)) {
            return "STARTED";
        }
        return "REGISTRATION";
    }
}
