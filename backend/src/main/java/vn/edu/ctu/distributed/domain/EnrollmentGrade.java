package vn.edu.ctu.distributed.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

import vn.edu.ctu.distributed.common.AppConstants;

import java.math.BigDecimal;
import java.time.Instant;

@Entity
@Table(name = "diem_so")
public class EnrollmentGrade {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id")
    private Long enrollmentId;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "ma_sinh_vien", nullable = false)
    private Student student;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "ma_hoc_phan", nullable = false)
    private Course course;

    @Column(name = "hoc_ky", nullable = false, length = 30)
    private String semester;

    @Column(name = "diem_qua_trinh", precision = 4, scale = 2)
    private BigDecimal midtermScore;

    @Column(name = "diem_thi", precision = 4, scale = 2)
    private BigDecimal finalScore;

    @Column(name = "diem_tong_ket", precision = 4, scale = 2)
    private BigDecimal totalScore;

    @Column(name = "diem_chu", length = 5)
    private String letterGrade;

    @Column(name = "xep_loai", length = 30)
    private String academicRank;

    @Column(name = "ti_le_qt", precision = 4, scale = 2)
    private BigDecimal midtermWeight = new BigDecimal("40.00");

    @Column(name = "ti_le_thi", precision = 4, scale = 2)
    private BigDecimal finalWeight = new BigDecimal("60.00");

    @Column(name = "trang_thai", nullable = false, length = 20)
    private String gradeStatus = AppConstants.GRADE_STATUS_DRAFT;

    @Column(name = "ngay_cap_nhat", nullable = false)
    private Instant updatedAt = Instant.now();

    public Long getEnrollmentId() {
        return enrollmentId;
    }

    public void setEnrollmentId(Long enrollmentId) {
        this.enrollmentId = enrollmentId;
    }

    public Student getStudent() {
        return student;
    }

    public void setStudent(Student student) {
        this.student = student;
    }

    public Course getCourse() {
        return course;
    }

    public void setCourse(Course course) {
        this.course = course;
    }

    public String getSemester() {
        return semester;
    }

    public void setSemester(String semester) {
        this.semester = semester;
    }

    public BigDecimal getMidtermScore() {
        return midtermScore;
    }

    public void setMidtermScore(BigDecimal midtermScore) {
        this.midtermScore = midtermScore;
    }

    public BigDecimal getFinalScore() {
        return finalScore;
    }

    public void setFinalScore(BigDecimal finalScore) {
        this.finalScore = finalScore;
    }

    public BigDecimal getTotalScore() {
        return totalScore;
    }

    public void setTotalScore(BigDecimal totalScore) {
        this.totalScore = totalScore;
    }

    public String getLetterGrade() {
        return letterGrade;
    }

    public void setLetterGrade(String letterGrade) {
        this.letterGrade = letterGrade;
    }

    public String getAcademicRank() {
        return academicRank;
    }

    public void setAcademicRank(String academicRank) {
        this.academicRank = academicRank;
    }

    public BigDecimal getMidtermWeight() {
        return midtermWeight;
    }

    public void setMidtermWeight(BigDecimal midtermWeight) {
        this.midtermWeight = midtermWeight;
    }

    public BigDecimal getFinalWeight() {
        return finalWeight;
    }

    public void setFinalWeight(BigDecimal finalWeight) {
        this.finalWeight = finalWeight;
    }

    public String getGradeStatus() {
        return gradeStatus;
    }

    public void setGradeStatus(String gradeStatus) {
        this.gradeStatus = gradeStatus;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }

    public void setUpdatedAt(Instant updatedAt) {
        this.updatedAt = updatedAt;
    }
}
