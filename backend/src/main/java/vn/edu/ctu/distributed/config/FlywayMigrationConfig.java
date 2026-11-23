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
