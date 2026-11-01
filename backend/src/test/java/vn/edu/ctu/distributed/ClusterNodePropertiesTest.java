package vn.edu.ctu.distributed;

import org.junit.jupiter.api.Test;
import vn.edu.ctu.distributed.config.ClusterNodeProperties;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class ClusterNodePropertiesTest {

    @Test
    void shouldResolveActiveNodeIpAndFailoverListForEachNode() {
        ClusterNodeProperties props = new ClusterNodeProperties();
        props.getCluster().setNode1Ip("100.70.94.89");
        props.getCluster().setNode2Ip("100.105.243.65");
        props.getCluster().setNode3Ip("100.101.21.27");
        props.getCluster().setNode4Ip("100.64.0.4");

        props.setNodeId(2);
        assertEquals("100.105.243.65", props.getActiveNodeIp());

        List<String> ordered = props.getAllNodeIpsOrderedByActiveNode();
        assertEquals("100.105.243.65", ordered.get(0));
        assertEquals(4, ordered.size());

        props.getMigration().setEnabled(true);
        props.getMigration().setSeedInitialData(false);
        assertTrue(props.getMigration().isEnabled());
        assertFalse(props.getMigration().isSeedInitialData());
    }
}
