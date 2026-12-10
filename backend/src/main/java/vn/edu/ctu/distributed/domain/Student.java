package vn.edu.ctu.distributed.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

@Entity
@Table(name = "sinh_vien")
public class Student {

    @Id
    @Column(name = "ma_sinh_vien", length = 20)
    private String studentId;

    @Column(name = "ho_ten", nullable = false, length = 120)
    private String fullName;

    @Column(name = "ngay_sinh", nullable = false)
    private LocalDate dob;

    @Column(name = "gioi_tinh", nullable = false, length = 10)
    private String gender;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "id_khoa", nullable = false)
    private Department department;

    @Column(name = "gpa", precision = 3, scale = 2)
    private BigDecimal gpa;

    @Column(name = "xu_huong_gpa", precision = 4, scale = 2)
    private BigDecimal gpaTrend;

    @Column(name = "trang_thai", nullable = false, length = 20)
    private String academicStatus = "ACTIVE";

    @Column(name = "ngay_cap_nhat", nullable = false)
    private Instant updatedAt = Instant.now();

    public String getStudentId() {
        return studentId;
    }

    public void setStudentId(String studentId) {
        this.studentId = studentId;
    }

    public String getFullName() {
        return fullName;
    }

    public void setFullName(String fullName) {
        this.fullName = fullName;
    }

    public LocalDate getDob() {
        return dob;
    }

    public void setDob(LocalDate dob) {
        this.dob = dob;
    }

    public String getGender() {
        return gender;
    }

    public void setGender(String gender) {
        this.gender = gender;
    }

    public Department getDepartment() {
        return department;
    }

    public void setDepartment(Department department) {
        this.department = department;
    }

    public BigDecimal getGpa() {
        return gpa;
    }

    public void setGpa(BigDecimal gpa) {
        this.gpa = gpa;
    }

    public BigDecimal getGpaTrend() {
        return gpaTrend;
    }

    public void setGpaTrend(BigDecimal gpaTrend) {
        this.gpaTrend = gpaTrend;
    }

    public String getAcademicStatus() {
        return academicStatus;
    }

    public void setAcademicStatus(String academicStatus) {
        this.academicStatus = academicStatus;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }

    public void setUpdatedAt(Instant updatedAt) {
        this.updatedAt = updatedAt;
    }
}
