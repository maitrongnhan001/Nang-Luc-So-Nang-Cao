package vn.edu.ctu.distributed;

import org.junit.jupiter.api.Test;
import org.springframework.boot.context.properties.bind.Binder;
import org.springframework.boot.env.YamlPropertySourceLoader;
import org.springframework.core.env.PropertySource;
import org.springframework.core.env.StandardEnvironment;
import org.springframework.core.io.ClassPathResource;
import vn.edu.ctu.distributed.config.ClusterNodeProperties;

import java.io.IOException;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class ClusterNodePropertiesTest {

    @Test
    void shouldResolveActiveNodeIpAndFailoverListForEachNode() {
        ClusterNodeProperties props = new ClusterNodeProperties();
        props.getCluster().setNode1Ip("100.70.94.89");
        props.getCluster().setNode2Ip("100.105.243.65");
        props.getCluster().setNode3Ip("100.101.21.27");
        props.getCluster().setNode4Ip("100.x.y.z");

        props.setNodeId(2);
        assertEquals("100.105.243.65", props.getActiveNodeIp());

        List<String> ordered = props.getAllNodeIpsOrderedByActiveNode();
        assertEquals("100.105.243.65", ordered.get(0));
        assertEquals(3, ordered.size());
        assertFalse(ordered.contains("100.x.y.z"));

        props.getMigration().setEnabled(true);
        props.getMigration().setSeedInitialData(false);
        assertTrue(props.getMigration().isEnabled());
        assertFalse(props.getMigration().isSeedInitialData());
    }

    @Test
    void shouldNotHardcodeClusterIpsOrCredentialsInJava() {
        ClusterNodeProperties props = new ClusterNodeProperties();
        ClusterNodeProperties.Cluster cluster = props.getCluster();

        assertNull(cluster.getNode1Ip());
        assertNull(cluster.getNode2Ip());
        assertNull(cluster.getNode3Ip());
        assertNull(cluster.getNode4Ip());
        assertNull(cluster.getYbDb());
        assertNull(cluster.getYbUser());
        assertNull(cluster.getYbPassword());
        assertNull(cluster.getRedisMasterName());
        assertNull(cluster.getRedisHost());
        assertEquals(0, cluster.getYsqlPort());
        assertEquals(0, cluster.getRedisPort());
        assertEquals(0, cluster.getReplicationFactor());
    }

    @Test
    void shouldBindNodeIpsAndClusterSettingsFromApplicationYml() throws IOException {
        YamlPropertySourceLoader loader = new YamlPropertySourceLoader();
        List<PropertySource<?>> sources = loader.load("application", new ClassPathResource("application.yml"));

        StandardEnvironment env = new StandardEnvironment();
        sources.forEach(ps -> env.getPropertySources().addLast(ps));

        ClusterNodeProperties props = Binder.get(env).bind("app", ClusterNodeProperties.class).get();
        ClusterNodeProperties.Cluster cluster = props.getCluster();

        assertEquals(env.getProperty("NODE1_IP", "ctk629-db.maitrongnhan.site"), cluster.getNode1Ip());
        assertEquals(env.getProperty("NODE2_IP", "100.105.243.65"), cluster.getNode2Ip());
        assertEquals(env.getProperty("NODE3_IP", "100.101.21.27"), cluster.getNode3Ip());
        assertEquals(env.getProperty("NODE4_IP", "100.64.0.4"), cluster.getNode4Ip());
        assertEquals(5433, cluster.getYsqlPort());
        assertEquals(6379, cluster.getRedisPort());
        assertEquals(3, cluster.getReplicationFactor());
        assertEquals(env.getProperty("YB_DB", "nhan_db"), cluster.getYbDb());
        assertEquals(env.getProperty("YB_USER", "nhan"), cluster.getYbUser());
        assertEquals(env.getProperty("YB_PASSWORD", "StrongPassword123!"), cluster.getYbPassword());
        assertEquals(env.getProperty("REDIS_HOST", "127.0.0.1"), cluster.getRedisHost());
        assertEquals("mymaster", cluster.getRedisMasterName());
    }
}
