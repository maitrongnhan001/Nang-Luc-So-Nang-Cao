package vn.edu.ctu.distributed.config;

import org.flywaydb.core.Flyway;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.annotation.Order;

import javax.sql.DataSource;
import java.util.ArrayList;
import java.util.List;

@Configuration
public class FlywayMigrationConfig {

    private static final Logger log = LoggerFactory.getLogger(FlywayMigrationConfig.class);

    @Bean
    @Order(2)
    public ApplicationRunner initSchemaPatch(DataSource dataSource) {
        return args -> {
            try (var conn = dataSource.getConnection(); var stmt = conn.createStatement()) {
                stmt.execute("ALTER TABLE hoc_ky_hoc_phan ADD COLUMN IF NOT EXISTS ti_le_qt INT NOT NULL DEFAULT 40");
                stmt.execute("ALTER TABLE hoc_ky_hoc_phan ADD COLUMN IF NOT EXISTS ti_le_thi INT NOT NULL DEFAULT 60");
                stmt.execute("UPDATE hoc_ky_hoc_phan SET ti_le_qt = 40 WHERE ti_le_qt IS NULL");
                stmt.execute("UPDATE hoc_ky_hoc_phan SET ti_le_thi = 60 WHERE ti_le_thi IS NULL");

                stmt.execute("""
                    DO $$
                    BEGIN
                        IF EXISTS (
                            SELECT 1
                            FROM information_schema.columns
                            WHERE table_name = 'hoc_phan'
                              AND column_name = 'ti_le_qt'
                        ) THEN
                            UPDATE hoc_ky_hoc_phan hkhp
                            SET ti_le_qt = COALESCE(hp.ti_le_qt, 40),
                                ti_le_thi = COALESCE(hp.ti_le_thi, 60)
                            FROM hoc_phan hp
                            WHERE hp.ma_hoc_phan = hkhp.ma_hoc_phan;
                        END IF;
                    END $$;
                """);

                stmt.execute("""
                    DO $$
                    BEGIN
                        IF EXISTS (
                            SELECT 1
                            FROM information_schema.tables
                            WHERE table_schema = current_schema()
                              AND table_name = 'phien_ban_mon_hoc'
                        ) THEN
                            ALTER TABLE hoc_phan DROP COLUMN IF EXISTS ti_le_qt;
                            ALTER TABLE hoc_phan DROP COLUMN IF EXISTS ti_le_thi;
                        END IF;
                    END $$;
                """);

                stmt.execute("ALTER TABLE diem_so ADD COLUMN IF NOT EXISTS ti_le_qt INT DEFAULT 40");
                stmt.execute("ALTER TABLE diem_so ADD COLUMN IF NOT EXISTS ti_le_thi INT DEFAULT 60");
                stmt.execute("ALTER TABLE diem_so ALTER COLUMN ti_le_qt TYPE INT USING ROUND(ti_le_qt::numeric)::INT");
                stmt.execute("ALTER TABLE diem_so ALTER COLUMN ti_le_qt SET DEFAULT 40");
                stmt.execute("ALTER TABLE diem_so ALTER COLUMN ti_le_thi TYPE INT USING ROUND(ti_le_thi::numeric)::INT");
                stmt.execute("ALTER TABLE diem_so ALTER COLUMN ti_le_thi SET DEFAULT 60");
                stmt.execute("UPDATE diem_so SET ti_le_qt = 40 WHERE ti_le_qt IS NULL");
                stmt.execute("UPDATE diem_so SET ti_le_thi = 60 WHERE ti_le_thi IS NULL");

                stmt.execute("""
                    CREATE OR REPLACE PROCEDURE sp_calculate_student_gpa(p_student_id VARCHAR)
                    LANGUAGE plpgsql
                    AS $$
                    DECLARE
                        v_new_gpa NUMERIC(4, 2);
                        v_old_gpa NUMERIC(4, 2);
                        v_total_credits INT;
                        v_weighted_sum NUMERIC(8, 2);
                    BEGIN
                        SELECT gpa INTO v_old_gpa FROM sinh_vien WHERE ma_sinh_vien = p_student_id;

                        SELECT
                            COALESCE(SUM(
                                ROUND((COALESCE(eg.diem_tong_ket, 0) / 10.0) * 4.0, 2) * COALESCE(hp.so_tin_chi, 3)
                            ), 0),
                            COALESCE(SUM(COALESCE(hp.so_tin_chi, 3)), 0)
                        INTO v_weighted_sum, v_total_credits
                        FROM diem_so eg
                        JOIN hoc_phan hp ON eg.ma_hoc_phan = hp.ma_hoc_phan
                        WHERE eg.ma_sinh_vien = p_student_id
                          AND eg.diem_tong_ket IS NOT NULL
                          AND eg.trang_thai = 'SAVED';

                        IF v_total_credits > 0 THEN
                            v_new_gpa := ROUND(v_weighted_sum / v_total_credits, 2);
                        ELSE
                            v_new_gpa := NULL;
                        END IF;

                        UPDATE sinh_vien
                        SET gpa = v_new_gpa,
                            xu_huong_gpa = CASE
                                WHEN v_new_gpa IS NULL THEN 0.00
                                WHEN v_old_gpa IS NULL THEN 0.00
                                WHEN v_new_gpa <> v_old_gpa THEN ROUND(v_new_gpa - v_old_gpa, 2)
                                ELSE COALESCE(xu_huong_gpa, 0.00)
                            END,
                            ngay_cap_nhat = CURRENT_TIMESTAMP
                        WHERE ma_sinh_vien = p_student_id;
                    END;
                    $$;
                """);
                log.info("✅ Database schema patch for integer grade weights (ti_le_qt, ti_le_thi) and sp_calculate_student_gpa applied.");
            } catch (Exception ex) {
                log.warn("⚠️ Database schema patch warning: {}", ex.getMessage());
            }
        };
    }

    @Bean
    @Order(1)
    public ApplicationRunner initSubjectCatalogPatch(DataSource dataSource) {
        return args -> {
            try (var conn = dataSource.getConnection(); var stmt = conn.createStatement()) {
                stmt.execute("""
                    CREATE TABLE IF NOT EXISTS mon_hoc (
                        ma_mon_hoc VARCHAR(20) PRIMARY KEY,
                        current_version INT NOT NULL DEFAULT 1,
                        ngay_tao TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
                        ngay_cap_nhat TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
                    )
                """);

                stmt.execute("""
                    CREATE TABLE IF NOT EXISTS phien_ban_mon_hoc (
                        id BIGSERIAL PRIMARY KEY,
                        ma_mon_hoc VARCHAR(20) NOT NULL REFERENCES mon_hoc(ma_mon_hoc) ON DELETE CASCADE,
                        ma_hoc_phan VARCHAR(20) NOT NULL UNIQUE,
                        version INT NOT NULL,
                        ten_mon_hoc VARCHAR(150) NOT NULL,
                        so_tin_chi INT NOT NULL CHECK (so_tin_chi > 0),
                        id_khoa INT REFERENCES khoa(id_khoa) ON DELETE SET NULL,
                        ti_le_qt INT NOT NULL DEFAULT 40 CHECK (ti_le_qt >= 0 AND ti_le_qt <= 60),
                        ti_le_thi INT NOT NULL DEFAULT 60 CHECK (ti_le_thi >= 40 AND ti_le_thi <= 100),
                        mo_ta TEXT,
                        is_active BOOLEAN NOT NULL DEFAULT TRUE,
                        ngay_tao TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
                        UNIQUE (ma_mon_hoc, version)
                    )
                """);

                stmt.execute("CREATE INDEX IF NOT EXISTS idx_phien_ban_mon_hoc_active ON phien_ban_mon_hoc (ma_mon_hoc, is_active)");

                stmt.execute("ALTER TABLE hoc_phan ADD COLUMN IF NOT EXISTS subject_version_id BIGINT REFERENCES phien_ban_mon_hoc(id) ON DELETE RESTRICT");

                stmt.execute("""
                    INSERT INTO mon_hoc (ma_mon_hoc, current_version)
                    SELECT hp.ma_hoc_phan, 1
                    FROM hoc_phan hp
                    ON CONFLICT (ma_mon_hoc) DO NOTHING
                """);

                stmt.execute("""
                    INSERT INTO phien_ban_mon_hoc (
                        ma_mon_hoc, ma_hoc_phan, version, ten_mon_hoc, so_tin_chi, id_khoa, ti_le_qt, ti_le_thi, is_active
                    )
                    SELECT
                        hp.ma_hoc_phan,
                        hp.ma_hoc_phan,
                        1,
                        hp.ten_hoc_phan,
                        hp.so_tin_chi,
                        hp.id_khoa,
                        COALESCE((SELECT hkhp.ti_le_qt FROM hoc_ky_hoc_phan hkhp WHERE hkhp.ma_hoc_phan = hp.ma_hoc_phan LIMIT 1), 40),
                        COALESCE((SELECT hkhp.ti_le_thi FROM hoc_ky_hoc_phan hkhp WHERE hkhp.ma_hoc_phan = hp.ma_hoc_phan LIMIT 1), 60),
                        TRUE
                    FROM hoc_phan hp
                    ON CONFLICT (ma_hoc_phan) DO NOTHING
                """);

                stmt.execute("""
                    UPDATE hoc_phan hp
                    SET subject_version_id = pb.id
                    FROM phien_ban_mon_hoc pb
                    WHERE pb.ma_hoc_phan = hp.ma_hoc_phan
                      AND hp.subject_version_id IS NULL
                """);

                log.info("✅ Subject Catalog schema patch (mon_hoc, phien_ban_mon_hoc, hoc_phan.subject_version_id) applied.");
            } catch (Exception ex) {
                log.warn("⚠️ Subject Catalog schema patch warning: {}", ex.getMessage());
            }
        };
    }

    @Bean
    @Order(2)
    public ApplicationRunner initTeacherTablePatch(DataSource dataSource) {
        return args -> {
            try (var conn = dataSource.getConnection(); var stmt = conn.createStatement()) {
                stmt.execute("""
                    CREATE TABLE IF NOT EXISTS giang_vien (
                        id BIGSERIAL PRIMARY KEY,
                        ho_ten VARCHAR(120) NOT NULL UNIQUE,
                        email VARCHAR(120),
                        so_dien_thoai VARCHAR(30),
                        hoc_vi VARCHAR(60),
                        ngay_tao TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
                    )
                """);

                stmt.execute("""
                    INSERT INTO giang_vien (ho_ten)
                    SELECT DISTINCT TRIM(giang_vien)
                    FROM hoc_ky_hoc_phan
                    WHERE giang_vien IS NOT NULL
                      AND TRIM(giang_vien) <> ''
                      AND LOWER(TRIM(giang_vien)) <> 'chưa phân công'
                    ON CONFLICT (ho_ten) DO NOTHING
                """);

                stmt.execute("""
                    INSERT INTO giang_vien (ho_ten)
                    SELECT DISTINCT TRIM(ten_giang_vien)
                    FROM hoc_phan
                    WHERE ten_giang_vien IS NOT NULL
                      AND TRIM(ten_giang_vien) <> ''
                      AND LOWER(TRIM(ten_giang_vien)) <> 'chưa phân công'
                    ON CONFLICT (ho_ten) DO NOTHING
                """);

                log.info("✅ Teacher table schema patch (giang_vien) applied.");
            } catch (Exception ex) {
                log.warn("⚠️ Teacher table schema patch warning: {}", ex.getMessage());
            }
        };
    }

    @Bean
    @Order(2)
    public ApplicationRunner initUserTablePatch(DataSource dataSource) {
        return args -> {
            try (var conn = dataSource.getConnection(); var stmt = conn.createStatement()) {
                stmt.execute("""
                    CREATE TABLE IF NOT EXISTS nguoi_dung (
                        id BIGSERIAL PRIMARY KEY,
                        ten_dang_nhap VARCHAR(60) NOT NULL UNIQUE,
                        mat_khau_hash VARCHAR(255) NOT NULL,
                        ho_ten VARCHAR(120) NOT NULL,
                        email VARCHAR(120),
                        vai_tro VARCHAR(30) NOT NULL DEFAULT 'ADMIN',
                        trang_thai VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
                        ngay_tao TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
                        ngay_cap_nhat TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
                    )
                """);

                stmt.execute("""
                    INSERT INTO nguoi_dung (ten_dang_nhap, mat_khau_hash, ho_ten, email, vai_tro, trang_thai)
                    VALUES (
                        'admin',
                        'sha256:240be518fabd2724ddb6f04eeb1da5967448d7e831c08c8fa822809f74c720a9',
                        'Quản trị viên Hệ thống',
                        'admin@ctu.edu.vn',
                        'ADMIN',
                        'ACTIVE'
                    )
                    ON CONFLICT (ten_dang_nhap) DO NOTHING
                """);

                log.info("✅ User table schema patch (nguoi_dung) applied.");
            } catch (Exception ex) {
                log.warn("⚠️ User table schema patch warning: {}", ex.getMessage());
            }
        };
    }

    @Bean
    @Order(0)
    public ApplicationRunner runDatabaseMigrations(DataSource dataSource, ClusterNodeProperties props) {
        return args -> {
            boolean migrationEnabled = props.getMigration().isEnabled();
            boolean seedInitialData = props.getMigration().isSeedInitialData();

            if (!migrationEnabled) {
                log.info("⏩ [Node {}] Database migration skipped (app.migration.enabled=false)", props.getNodeId());
                return;
            }

            List<String> locations = new ArrayList<>();
            locations.add("classpath:db/migration");
            if (seedInitialData) {
                locations.add("classpath:db/seed");
            }

            log.info("🛠️ [Node {}] Running Flyway migrations (enabled={}, seedInitialData={}, locations={})",
                    props.getNodeId(), migrationEnabled, seedInitialData, locations);

            try {
                Flyway flyway = Flyway.configure()
                        .dataSource(dataSource)
                        .locations(locations.toArray(new String[0]))
                        .baselineOnMigrate(true)
                        .outOfOrder(true)
                        .executeInTransaction(false)
                        .load();

                var result = flyway.migrate();
                log.info("✅ [Node {}] Flyway migration completed! Executed {} migration(s), schema version: {}",
                        props.getNodeId(), result.migrationsExecuted, result.targetSchemaVersion);
            } catch (Exception ex) {
                log.warn("⚠️ [Node {}] Flyway migration warning/error: {}", props.getNodeId(), ex.getMessage());
            }
        };
    }
}
