package vn.edu.ctu.distributed.config;

import com.zaxxer.hikari.HikariConfig;
import com.zaxxer.hikari.HikariDataSource;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Primary;

import javax.sql.DataSource;
import java.util.List;
import java.util.stream.Collectors;

@Configuration
public class DataSourceRoutingConfig {

        private static final Logger log = LoggerFactory.getLogger(DataSourceRoutingConfig.class);

        @Bean
        @Primary
        public DataSource dataSource(ClusterNodeProperties props) {
                int port = props.getCluster().getYsqlPort();
                List<String> orderedIps = props.getAllNodeIpsOrderedByActiveNode();
                String hosts = orderedIps.stream()
                                .map(ip -> ip + ":" + port)
                                .collect(Collectors.joining(","));

                String jdbcUrl = String.format(
                                "jdbc:postgresql://%s/%s?targetServerType=any&loadBalanceHosts=false&connectTimeout=5&socketTimeout=10",
                                hosts,
                                props.getCluster().getYbDb());

                log.info("🚀 [Node {}] Binding primary YugabyteDB DataSource to particular node {}:{} (Cluster failover list: {})",
                                props.getNodeId(), props.getActiveNodeIp(), port, hosts);

                HikariConfig config = new HikariConfig();
                config.setJdbcUrl(jdbcUrl);
                config.setUsername(props.getCluster().getYbUser());
                config.setPassword(props.getCluster().getYbPassword());
                config.setDriverClassName("org.postgresql.Driver");
                config.setMaximumPoolSize(12);
                config.setMinimumIdle(2);
                config.setConnectionTimeout(15000);
                config.setValidationTimeout(3000);
                config.setInitializationFailTimeout(-1);
                return new HikariDataSource(config);
        }
}
