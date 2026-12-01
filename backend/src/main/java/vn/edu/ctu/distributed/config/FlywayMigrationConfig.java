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
    @Order(0)
    public ApplicationRunner initSchemaPatch(DataSource dataSource) {
        return args -> {
            try (var conn = dataSource.getConnection(); var stmt = conn.createStatement()) {
                stmt.execute("ALTER TABLE hoc_phan ADD COLUMN IF NOT EXISTS ti_le_qt INT DEFAULT 40");
                stmt.execute("ALTER TABLE hoc_phan ADD COLUMN IF NOT EXISTS ti_le_thi INT DEFAULT 60");
                stmt.execute("ALTER TABLE hoc_phan ALTER COLUMN ti_le_qt TYPE INT USING ROUND(ti_le_qt::numeric)::INT");
                stmt.execute("ALTER TABLE hoc_phan ALTER COLUMN ti_le_qt SET DEFAULT 40");
                stmt.execute("ALTER TABLE hoc_phan ALTER COLUMN ti_le_thi TYPE INT USING ROUND(ti_le_thi::numeric)::INT");
                stmt.execute("ALTER TABLE hoc_phan ALTER COLUMN ti_le_thi SET DEFAULT 60");
                stmt.execute("UPDATE hoc_phan SET ti_le_qt = 40 WHERE ti_le_qt IS NULL");
                stmt.execute("UPDATE hoc_phan SET ti_le_thi = 60 WHERE ti_le_thi IS NULL");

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
