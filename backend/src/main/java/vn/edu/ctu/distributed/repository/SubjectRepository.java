package vn.edu.ctu.distributed.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import vn.edu.ctu.distributed.domain.Subject;

public interface SubjectRepository extends JpaRepository<Subject, String> {
}
