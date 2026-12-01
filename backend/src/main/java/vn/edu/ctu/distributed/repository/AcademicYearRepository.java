package vn.edu.ctu.distributed.repository;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Map;
import java.util.Optional;

@Repository
public class AcademicYearRepository {

    private final JdbcTemplate jdbcTemplate;

    public AcademicYearRepository(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    public List<Map<String, Object>> findAllAcademicYears() {
        String sql = "SELECT id_nam_hoc, ten_nam_hoc, nam_bat_dau, nam_ket_thuc FROM nam_hoc ORDER BY nam_bat_dau DESC";
        return jdbcTemplate.queryForList(sql);
    }

    public List<Map<String, Object>> findSemestersByYearId(int yearId) {
        String sql = "SELECT id_hoc_ky, ma_hoc_ky, ten_hoc_ky, hoc_ky_so FROM hoc_ky WHERE id_nam_hoc = ? ORDER BY hoc_ky_so ASC";
        return jdbcTemplate.queryForList(sql, yearId);
    }

    public boolean existsByName(String name) {
        if (name == null || name.isBlank()) {
            return false;
        }
        String compactName = name.replaceAll("\\s+", "").toLowerCase();
        Integer count = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM nam_hoc WHERE LOWER(REPLACE(ten_nam_hoc, ' ', '')) = ?",
                Integer.class,
                compactName
        );
        return count != null && count > 0;
    }

    public boolean existsDuplicate(String name, int startYear, int endYear) {
        String compactName = name == null ? "" : name.replaceAll("\\s+", "").toLowerCase();
        Integer count = jdbcTemplate.queryForObject(
                """
                SELECT COUNT(*) FROM nam_hoc
                WHERE LOWER(REPLACE(ten_nam_hoc, ' ', '')) = ?
                   OR (nam_bat_dau = ? AND nam_ket_thuc = ?)
                """,
                Integer.class,
                compactName, startYear, endYear
        );
        return count != null && count > 0;
    }

    public int findMaxAcademicYearId() {
        Integer maxId = jdbcTemplate.queryForObject("SELECT COALESCE(MAX(id_nam_hoc), 0) FROM nam_hoc", Integer.class);
        return maxId != null ? maxId : 0;
    }

    public void insertAcademicYear(int id, String name, int startYear, int endYear) {
        jdbcTemplate.update(
                "INSERT INTO nam_hoc (id_nam_hoc, ten_nam_hoc, nam_bat_dau, nam_ket_thuc) VALUES (?, ?, ?, ?)",
                id, name, startYear, endYear
        );
    }

    public int findMaxSemesterId() {
        Integer maxId = jdbcTemplate.queryForObject("SELECT COALESCE(MAX(id_hoc_ky), 0) FROM hoc_ky", Integer.class);
        return maxId != null ? maxId : 0;
    }

    public void insertSemester(int id, String code, String name, int semesterNum, int yearId, int deptId) {
        jdbcTemplate.update(
                "INSERT INTO hoc_ky (id_hoc_ky, ma_hoc_ky, ten_hoc_ky, hoc_ky_so, id_nam_hoc, id_khoa) VALUES (?, ?, ?, ?, ?, ?)",
                id, code, name, semesterNum, yearId, deptId
        );
    }

    public Optional<Integer> resolveSemesterId(String semester) {
        if (semester == null || semester.isBlank()) {
            return Optional.empty();
        }
        try {
            List<Integer> ids = jdbcTemplate.query(
                    "SELECT id_hoc_ky FROM hoc_ky WHERE ma_hoc_ky = ? OR ten_hoc_ky ILIKE ? LIMIT 1",
                    (rs, rowNum) -> rs.getInt("id_hoc_ky"),
                    semester.trim(), "%" + semester.trim() + "%"
            );
            return ids.isEmpty() ? Optional.empty() : Optional.of(ids.get(0));
        } catch (Exception ex) {
            return Optional.empty();
        }
    }
}
