package vn.edu.ctu.distributed.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import vn.edu.ctu.distributed.domain.Department;

public interface DepartmentRepository extends JpaRepository<Department, Integer> {
}
