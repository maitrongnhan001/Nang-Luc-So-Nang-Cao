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

import java.time.Instant;

@Entity
@Table(name = "phien_ban_mon_hoc")
public class SubjectVersion {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id")
    private Long id;

    @ManyToOne(fetch = FetchType.EAGER, optional = false)
    @JoinColumn(name = "ma_mon_hoc", nullable = false)
    private Subject subject;

    @Column(name = "ma_hoc_phan", nullable = false, unique = true, length = 20)
    private String courseCode;

    @Column(name = "version", nullable = false)
    private Integer version;

    @Column(name = "ten_mon_hoc", nullable = false, length = 150)
    private String subjectName;

    @Column(name = "so_tin_chi", nullable = false)
    private Integer credits;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "id_khoa")
    private Department department;

    @Column(name = "ti_le_qt", nullable = false)
    private Integer midtermWeight = 40;

    @Column(name = "ti_le_thi", nullable = false)
    private Integer finalWeight = 60;

    @Column(name = "mo_ta")
    private String description;

    @Column(name = "is_active", nullable = false)
    private Boolean active = Boolean.TRUE;

    @Column(name = "ngay_tao", nullable = false)
    private Instant createdAt = Instant.now();

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public Subject getSubject() {
        return subject;
    }

    public void setSubject(Subject subject) {
        this.subject = subject;
    }

    public String getCourseCode() {
        return courseCode;
    }

    public void setCourseCode(String courseCode) {
        this.courseCode = courseCode;
    }

    public Integer getVersion() {
        return version;
    }

    public void setVersion(Integer version) {
        this.version = version;
    }

    public String getSubjectName() {
        return subjectName;
    }

    public void setSubjectName(String subjectName) {
        this.subjectName = subjectName;
    }

    public Integer getCredits() {
        return credits;
    }

    public void setCredits(Integer credits) {
        this.credits = credits;
    }

    public Department getDepartment() {
        return department;
    }

    public void setDepartment(Department department) {
        this.department = department;
    }

    public Integer getMidtermWeight() {
        return midtermWeight;
    }

    public void setMidtermWeight(Integer midtermWeight) {
        this.midtermWeight = midtermWeight;
    }

    public Integer getFinalWeight() {
        return finalWeight;
    }

    public void setFinalWeight(Integer finalWeight) {
        this.finalWeight = finalWeight;
    }

    public String getDescription() {
        return description;
    }

    public void setDescription(String description) {
        this.description = description;
    }

    public Boolean getActive() {
        return active;
    }

    public void setActive(Boolean active) {
        this.active = active;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(Instant createdAt) {
        this.createdAt = createdAt;
    }
}
