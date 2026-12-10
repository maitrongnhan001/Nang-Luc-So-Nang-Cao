package vn.edu.ctu.distributed.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/** Semester identity used to resolve a course offering's academic term. */
@Entity
@Table(name = "hoc_ky")
public class AcademicSemester {
    @Id
    @Column(name = "id_hoc_ky")
    private Integer semesterId;

    @Column(name = "ma_hoc_ky", nullable = false)
    private String semesterCode;

    public Integer getSemesterId() { return semesterId; }
    public String getSemesterCode() { return semesterCode; }
}
