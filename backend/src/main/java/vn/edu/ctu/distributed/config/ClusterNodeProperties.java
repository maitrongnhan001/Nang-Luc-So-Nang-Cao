package vn.edu.ctu.distributed.config;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Positive;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

import java.util.ArrayList;
import java.util.List;

@Validated
@ConfigurationProperties(prefix = "app")
public class ClusterNodeProperties {

    private int nodeId = 1;
    private Migration migration = new Migration();
    @Valid
    private Cluster cluster = new Cluster();

    public String getActiveNodeIp() {
        return getNodeIp(nodeId);
    }

    public String getNodeIp(int id) {
        return switch (id) {
            case 1 -> cluster.getNode1Ip();
            case 2 -> cluster.getNode2Ip();
            case 3 -> cluster.getNode3Ip();
            case 4 -> cluster.getNode4Ip();
            default -> cluster.getNode1Ip();
        };
    }

    public List<String> getAllNodeIpsOrderedByActiveNode() {
        List<String> ordered = new ArrayList<>();
        String activeIp = getNodeIp(nodeId);
        if (activeIp != null && !activeIp.isBlank() && !activeIp.contains("x")) {
            ordered.add(activeIp);
        }
        for (int i = 1; i <= 4; i++) {
            if (i != nodeId) {
                String ip = getNodeIp(i);
                if (ip != null && !ip.isBlank() && !ip.contains("x")) {
                    ordered.add(ip);
                }
            }
        }
        return ordered;
    }

    public int getNodeId() {
        return nodeId;
    }

    public void setNodeId(int nodeId) {
        this.nodeId = nodeId;
    }

    public Migration getMigration() {
        return migration;
    }

    public void setMigration(Migration migration) {
        this.migration = migration;
    }

    public Cluster getCluster() {
        return cluster;
    }

    public void setCluster(Cluster cluster) {
        this.cluster = cluster;
    }

    public static class Migration {
        private boolean enabled = true;
        private boolean seedInitialData = true;

        public boolean isEnabled() {
            return enabled;
        }

        public void setEnabled(boolean enabled) {
            this.enabled = enabled;
        }

        public boolean isSeedInitialData() {
            return seedInitialData;
        }

        public void setSeedInitialData(boolean seedInitialData) {
            this.seedInitialData = seedInitialData;
        }
    }

    public static class Cluster {
        @Positive
        private int replicationFactor;
        @NotBlank
        private String node1Ip;
        private String node2Ip;
        private String node3Ip;
        private String node4Ip;
        @Positive
        private int ysqlPort;
        @Positive
        private int ybMasterUiPort;
        @Positive
        private int ybMasterRpcPort;
        @Positive
        private int ybTserverUiPort;
        @Positive
        private int ybTserverRpcPort;
        @NotBlank
        private String ybDb;
        @NotBlank
        private String ybUser;
        private String ybPassword;
        @Positive
        private int redisPort;
        @Positive
        private int redisSentinelPort;
        @NotBlank
        private String redisMasterName;
        private String redisHost;
        private boolean useSentinel;

        public int getReplicationFactor() {
            return replicationFactor;
        }

        public void setReplicationFactor(int replicationFactor) {
            this.replicationFactor = replicationFactor;
        }

        public String getNode1Ip() {
            return node1Ip;
        }

        public void setNode1Ip(String node1Ip) {
            this.node1Ip = node1Ip;
        }

        public String getNode2Ip() {
            return node2Ip;
        }

        public void setNode2Ip(String node2Ip) {
            this.node2Ip = node2Ip;
        }

        public String getNode3Ip() {
            return node3Ip;
        }

        public void setNode3Ip(String node3Ip) {
            this.node3Ip = node3Ip;
        }

        public String getNode4Ip() {
            return node4Ip;
        }

        public void setNode4Ip(String node4Ip) {
            this.node4Ip = node4Ip;
        }

        public int getYsqlPort() {
            return ysqlPort;
        }

        public void setYsqlPort(int ysqlPort) {
            this.ysqlPort = ysqlPort;
        }

        public int getYbMasterUiPort() {
            return ybMasterUiPort;
        }

        public void setYbMasterUiPort(int ybMasterUiPort) {
            this.ybMasterUiPort = ybMasterUiPort;
        }

        public int getYbMasterRpcPort() {
            return ybMasterRpcPort;
        }

        public void setYbMasterRpcPort(int ybMasterRpcPort) {
            this.ybMasterRpcPort = ybMasterRpcPort;
        }

        public int getYbTserverUiPort() {
            return ybTserverUiPort;
        }

        public void setYbTserverUiPort(int ybTserverUiPort) {
            this.ybTserverUiPort = ybTserverUiPort;
        }

        public int getYbTserverRpcPort() {
            return ybTserverRpcPort;
        }

        public void setYbTserverRpcPort(int ybTserverRpcPort) {
            this.ybTserverRpcPort = ybTserverRpcPort;
        }

        public String getYbDb() {
            return ybDb;
        }

        public void setYbDb(String ybDb) {
            this.ybDb = ybDb;
        }

        public String getYbUser() {
            return ybUser;
        }

        public void setYbUser(String ybUser) {
            this.ybUser = ybUser;
        }

        public String getYbPassword() {
            return ybPassword;
        }

        public void setYbPassword(String ybPassword) {
            this.ybPassword = ybPassword;
        }

        public int getRedisPort() {
            return redisPort;
        }

        public void setRedisPort(int redisPort) {
            this.redisPort = redisPort;
        }

        public int getRedisSentinelPort() {
            return redisSentinelPort;
        }

        public void setRedisSentinelPort(int redisSentinelPort) {
            this.redisSentinelPort = redisSentinelPort;
        }

        public String getRedisMasterName() {
            return redisMasterName;
        }

        public void setRedisMasterName(String redisMasterName) {
            this.redisMasterName = redisMasterName;
        }

        public String getRedisHost() {
            return (redisHost != null && !redisHost.isBlank()) ? redisHost : null;
        }

        public void setRedisHost(String redisHost) {
            this.redisHost = redisHost;
        }

        public boolean isUseSentinel() {
            return useSentinel;
        }

        public void setUseSentinel(boolean useSentinel) {
            this.useSentinel = useSentinel;
        }
    }
}
