package vn.edu.ctu.distributed.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "departments")
public class Department {

    @Id
    @Column(name = "dept_id")
    private Integer deptId;

    @Column(name = "dept_code", nullable = false, unique = true, length = 20)
    private String deptCode;

    @Column(name = "dept_name", nullable = false, length = 120)
    private String deptName;

    @Column(name = "faculty_head", length = 100)
    private String facultyHead;

    @Column(name = "base_node_affinity", nullable = false)
    private Integer baseNodeAffinity = 1;

    public Integer getDeptId() {
        return deptId;
    }

    public void setDeptId(Integer deptId) {
        this.deptId = deptId;
    }

    public String getDeptCode() {
        return deptCode;
    }

    public void setDeptCode(String deptCode) {
        this.deptCode = deptCode;
    }

    public String getDeptName() {
        return deptName;
    }

    public void setDeptName(String deptName) {
        this.deptName = deptName;
    }

    public String getFacultyHead() {
        return facultyHead;
    }

    public void setFacultyHead(String facultyHead) {
        this.facultyHead = facultyHead;
    }

    public Integer getBaseNodeAffinity() {
        return baseNodeAffinity;
    }

    public void setBaseNodeAffinity(Integer baseNodeAffinity) {
        this.baseNodeAffinity = baseNodeAffinity;
    }
}
