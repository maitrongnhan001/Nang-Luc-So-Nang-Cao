package vn.edu.ctu.distributed;

import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.*;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import java.sql.*;
import java.util.UUID;
import static org.junit.jupiter.api.Assertions.*;

/** Runs only in an explicitly supplied test DB; every test owns a fresh private schema. */
@EnabledIfEnvironmentVariable(named = "TEST_DATABASE_URL", matches = ".+")
class CourseScheduleMigrationTest {
    private String schema;
    private Connection connection;

    static Connection connect() throws SQLException {
        return DriverManager.getConnection(System.getenv("TEST_DATABASE_URL"),
                System.getenv("TEST_DATABASE_USER"), System.getenv("TEST_DATABASE_PASSWORD"));
    }

    private Flyway flyway(String target) {
        return Flyway.configure().dataSource(System.getenv("TEST_DATABASE_URL"),
                        System.getenv("TEST_DATABASE_USER"), System.getenv("TEST_DATABASE_PASSWORD"))
                .schemas(schema).defaultSchema(schema)
                .locations("classpath:db/migration", "classpath:db/seed")
                .executeInTransaction(false).target(target).load();
    }

    @BeforeEach void originalSchema() throws Exception {
        schema = "course_schedule_qa_" + UUID.randomUUID().toString().replace("-", "");
        flyway("4").migrate();
        connection = connect();
        connection.setSchema(schema);
    }

    @AfterEach void cleanup() throws Exception {
        if (connection != null) {
            try (var statement = connection.createStatement()) {
                statement.execute("DROP SCHEMA " + schema + " CASCADE");
            } finally { connection.close(); }
        }
    }

    @Test void backfillCreatesMissingOfferingAndKeepsOtherTermsIndependent() throws Exception {
        try (var statement = connection.createStatement()) {
            statement.execute("""
                UPDATE hoc_phan SET ngay_bat_dau=DATE '2026-02-01',
                    ngay_ket_thuc=DATE '2026-06-01', ngay_huy=DATE '2026-01-15', trang_thai='CANCELLED'
                WHERE ma_hoc_phan='CS101'
            """);
            statement.execute("""
                DELETE FROM hoc_ky_hoc_phan o USING hoc_phan hp, hoc_ky hk
                WHERE o.ma_hoc_phan='CS101' AND hp.ma_hoc_phan=o.ma_hoc_phan
                  AND hk.id_hoc_ky=o.id_hoc_ky AND hk.ma_hoc_ky=hp.hoc_ky
            """);
            statement.execute("""
                INSERT INTO hoc_ky_hoc_phan(id_hoc_ky,ma_hoc_phan)
                SELECT hk.id_hoc_ky,'CS101' FROM hoc_ky hk, hoc_phan hp
                WHERE hp.ma_hoc_phan='CS101' AND hk.ma_hoc_ky<>hp.hoc_ky
                ORDER BY hk.id_hoc_ky LIMIT 1
                ON CONFLICT DO NOTHING
            """);
            flyway("latest").migrate();
            try (var rows = statement.executeQuery("""
                SELECT o.ngay_bat_dau, o.ngay_ket_thuc, o.ngay_huy, o.trang_thai
                FROM hoc_ky_hoc_phan o JOIN hoc_phan hp USING(ma_hoc_phan)
                JOIN hoc_ky hk USING(id_hoc_ky)
                WHERE hp.ma_hoc_phan='CS101' AND hk.ma_hoc_ky=hp.hoc_ky
            """)) {
                assertTrue(rows.next());
                assertEquals("2026-02-01", rows.getString(1));
                assertEquals("2026-06-01", rows.getString(2));
                assertEquals("2026-01-15", rows.getString(3));
                assertEquals("CANCELLED", rows.getString(4));
            }
            try (var rows = statement.executeQuery("""
                SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=current_schema()
                  AND table_name='hoc_ky_hoc_phan' AND column_name='ngay_bat_dau_dang_ky'
            """)) {
                rows.next();
                assertEquals(0, rows.getInt(1));
            }
            try (var rows = statement.executeQuery("""
                SELECT COUNT(*) FROM hoc_ky_hoc_phan o JOIN hoc_phan hp USING(ma_hoc_phan)
                JOIN hoc_ky hk USING(id_hoc_ky)
                WHERE hp.ma_hoc_phan='CS101' AND hk.ma_hoc_ky<>hp.hoc_ky
                  AND (o.ngay_bat_dau IS NOT NULL OR o.trang_thai='CANCELLED')
            """)) { rows.next(); assertEquals(0, rows.getInt(1)); }
            try (var rows = statement.executeQuery("""
                SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=current_schema()
                  AND table_name='hoc_phan' AND column_name IN
                  ('ngay_bat_dau_dang_ky','ngay_bat_dau','ngay_ket_thuc','ngay_huy','trang_thai')
            """)) { rows.next(); assertEquals(0, rows.getInt(1)); }
        }
    }

    @Test void unknownTermFailsBeforeRemovingSourceData() throws Exception {
        try (var statement = connection.createStatement()) {
            statement.execute("UPDATE hoc_phan SET hoc_ky='QA missing semester', ngay_bat_dau=DATE '2026-02-01' WHERE ma_hoc_phan='CS101'");
            var failure = assertThrows(org.flywaydb.core.api.FlywayException.class, () -> flyway("latest").migrate());
            assertTrue(failure.getMessage().contains("Cannot move course schedule"));
            try (var rows = statement.executeQuery("SELECT ngay_bat_dau FROM hoc_phan WHERE ma_hoc_phan='CS101'")) {
                assertTrue(rows.next()); assertEquals("2026-02-01", rows.getString(1));
            }
        }
    }
    @Test void existingTermSpecificValuesAreNotOverwritten() throws Exception {
        try (var statement = connection.createStatement()) {
            statement.execute("ALTER TABLE hoc_ky_hoc_phan ADD COLUMN ngay_bat_dau DATE, ADD COLUMN trang_thai VARCHAR(20)");
            statement.execute("""
                UPDATE hoc_ky_hoc_phan o SET ngay_bat_dau=DATE '2030-01-01', trang_thai='STARTED'
                FROM hoc_phan hp, hoc_ky hk WHERE o.ma_hoc_phan=hp.ma_hoc_phan
                  AND o.id_hoc_ky=hk.id_hoc_ky AND hk.ma_hoc_ky=hp.hoc_ky AND hp.ma_hoc_phan='CS101'
            """);
            statement.execute("UPDATE hoc_phan SET ngay_bat_dau=DATE '2026-01-01', trang_thai='CANCELLED' WHERE ma_hoc_phan='CS101'");
            flyway("latest").migrate();
            try (var rows = statement.executeQuery("""
                SELECT o.ngay_bat_dau, o.trang_thai FROM hoc_ky_hoc_phan o
                JOIN hoc_phan hp USING(ma_hoc_phan) JOIN hoc_ky hk USING(id_hoc_ky)
                WHERE hp.ma_hoc_phan='CS101' AND hp.hoc_ky=hk.ma_hoc_ky
            """)) {
                assertTrue(rows.next());
                assertEquals("2030-01-01", rows.getString(1));
                assertEquals("STARTED", rows.getString(2));
            }
        }
    }
}
