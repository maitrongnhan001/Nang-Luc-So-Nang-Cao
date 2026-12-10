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
import jakarta.persistence.Transient;

import java.time.Instant;
import java.time.LocalDate;

@Entity
@Table(name = "hop_dong_hoc_phi")
public class TuitionContract {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id_hop_dong")
    private Long contractId;

    @Column(name = "ma_hop_dong", nullable = false, unique = true, length = 30)
    private String contractCode;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "ma_sinh_vien", nullable = false)
    private Student student;

    @Column(name = "hoc_ky", nullable = false, length = 30)
    private String semester;

    /** FK to hoc_ky — required NOT NULL in DB; must be set on every insert/update. */
    @Column(name = "id_hoc_ky", nullable = false)
    private Integer semesterId;

    @Column(name = "so_tien_hoc_phi", nullable = false)
    private Long tuitionAmount;

    @Column(name = "mien_giam_hoc_bong", nullable = false)
    private Long scholarshipDeduction = 0L;

    @Column(name = "so_tien_da_dong", nullable = false)
    private Long paidAmount = 0L;

    @Column(name = "so_tien_con_no", nullable = false)
    private Long amountDue = 0L;

    @Column(name = "trang_thai_thanh_toan", nullable = false, length = 20)
    private String paymentStatus = "PENDING";

    /**
     * Due date is derived from the academic semester calendar.
     * Not mapped to {@code han_nop}: older prod DBs may lack that column, and selecting it
     * made /api/contracts fail as a misleading DB_UNAVAILABLE error.
     */
    @Transient
    private LocalDate dueDate;

    @Column(name = "ngay_lap", nullable = false)
    private Instant contractDate = Instant.now();

    @Column(name = "ngay_cap_nhat", nullable = false)
    private Instant updatedAt = Instant.now();

    public Long getContractId() {
        return contractId;
    }

    public void setContractId(Long contractId) {
        this.contractId = contractId;
    }

    public String getContractCode() {
        return contractCode;
    }

    public void setContractCode(String contractCode) {
        this.contractCode = contractCode;
    }

    public Student getStudent() {
        return student;
    }

    public void setStudent(Student student) {
        this.student = student;
    }

    public String getSemester() {
        return semester;
    }

    public void setSemester(String semester) {
        this.semester = semester;
    }

    public Integer getSemesterId() {
        return semesterId;
    }

    public void setSemesterId(Integer semesterId) {
        this.semesterId = semesterId;
    }

    public Long getTuitionAmount() {
        return tuitionAmount;
    }

    public void setTuitionAmount(Long tuitionAmount) {
        this.tuitionAmount = tuitionAmount;
    }

    public Long getScholarshipDeduction() {
        return scholarshipDeduction;
    }

    public void setScholarshipDeduction(Long scholarshipDeduction) {
        this.scholarshipDeduction = scholarshipDeduction;
    }

    public Long getPaidAmount() {
        return paidAmount;
    }

    public void setPaidAmount(Long paidAmount) {
        this.paidAmount = paidAmount;
    }

    public Long getAmountDue() {
        return amountDue;
    }

    public void setAmountDue(Long amountDue) {
        this.amountDue = amountDue;
    }

    public String getPaymentStatus() {
        return paymentStatus;
    }

    public void setPaymentStatus(String paymentStatus) {
        this.paymentStatus = paymentStatus;
    }

    public LocalDate getDueDate() {
        return dueDate;
    }

    public void setDueDate(LocalDate dueDate) {
        this.dueDate = dueDate;
    }

    public Instant getContractDate() {
        return contractDate;
    }

    public void setContractDate(Instant contractDate) {
        this.contractDate = contractDate;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }

    public void setUpdatedAt(Instant updatedAt) {
        this.updatedAt = updatedAt;
    }
}
