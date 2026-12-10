package vn.edu.ctu.distributed.service;

import jakarta.annotation.PreDestroy;
import org.springframework.stereotype.Service;
import vn.edu.ctu.distributed.common.ResourceNotFoundException;
import vn.edu.ctu.distributed.config.ClusterNodeProperties;
import vn.edu.ctu.distributed.web.dto.ClusterDtos.*;

import java.net.InetSocketAddress;
import java.net.Socket;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@Service
public class ClusterMonitorService {

    private static final int PROBE_TIMEOUT_MS = 250;
    private static final long CACHE_TTL_NANOS = 2_500_000_000L;

    private final ClusterNodeProperties props;
    private final Map<Integer, Boolean> simulatedDownNodes = new ConcurrentHashMap<>();
    private final ExecutorService probeExecutor = Executors.newFixedThreadPool(4, r -> {
        Thread t = new Thread(r, "cluster-probe");
        t.setDaemon(true);
        return t;
    });
    private volatile ClusterNodesResponse cachedResponse;
    private volatile long cachedAtNanos;

    public ClusterMonitorService(ClusterNodeProperties props) {
        this.props = props;
    }

    @PreDestroy
    public void shutdownExecutor() {
        probeExecutor.shutdownNow();
    }

    public ClusterNodesResponse getClusterNodes() {
        ClusterNodesResponse cached = cachedResponse;
        if (cached != null && (System.nanoTime() - cachedAtNanos) < CACHE_TTL_NANOS) {
            return cached;
        }

        List<CompletableFuture<NodeProbeOutcome>> futures = new ArrayList<>(4);
        for (int nodeId = 1; nodeId <= 4; nodeId++) {
            final int id = nodeId;
            futures.add(CompletableFuture.supplyAsync(() -> probeNode(id), probeExecutor));
        }

        List<ClusterNodeItem> nodes = new ArrayList<>(4);
        int upCount = 0;
        for (CompletableFuture<NodeProbeOutcome> future : futures) {
            NodeProbeOutcome outcome = future.join();
            nodes.add(outcome.item());
            if ("UP".equals(outcome.item().status())) {
                upCount++;
            }
        }

        boolean clusterStable = upCount >= 3 || upCount >= 1;
        ClusterNodesResponse fresh = new ClusterNodesResponse(
                props.getCluster().getReplicationFactor(),
                props.getNodeId(),
                clusterStable,
                nodes
        );
        cachedResponse = fresh;
        cachedAtNanos = System.nanoTime();
        return fresh;
    }

    private NodeProbeOutcome probeNode(int nodeId) {
        int[][] defaultMetrics = {
                {24, 32, 12, 6, 12},
                {16, 41, 14, 5, 13},
                {21, 29, 13, 5, 13},
                {18, 37, 15, 4, 14}
        };
        String[] uptimes = {"12d 4h 28m", "11d 22h 15m", "12d 8h 43m", "11d 18h 33m"};

        String ip = props.getNodeIp(nodeId);
        String hostname = String.format("hostnode%02d.edu.local", nodeId);
        boolean simulatedDown = Boolean.TRUE.equals(simulatedDownNodes.get(nodeId));

        int ysqlPort = props.getCluster().getYsqlPort();
        int redisPort = props.getCluster().getRedisPort();
        int sentinelPort = props.getCluster().getRedisSentinelPort();

        int probeLatency = defaultMetrics[nodeId - 1][2];
        boolean ysqlReachable = false;
        boolean redisReachable = false;
        boolean sentinelReachable = false;

        if (!simulatedDown && ip != null && !ip.contains("x")) {
            long t0 = System.nanoTime();
            ysqlReachable = probePort(ip, ysqlPort, PROBE_TIMEOUT_MS);
            if (ysqlReachable) {
                probeLatency = Math.max(1, (int) ((System.nanoTime() - t0) / 1_000_000L));
            }
            String redisProbeHost = (props.getCluster().getRedisHost() != null && nodeId == props.getNodeId())
                    ? props.getCluster().getRedisHost()
                    : ip;
            redisReachable = probePort(redisProbeHost, redisPort, PROBE_TIMEOUT_MS);
            sentinelReachable = probePort(ip, sentinelPort, PROBE_TIMEOUT_MS);
        }

        String status;
        if (simulatedDown) {
            status = "SIMULATED_DOWN";
        } else if (ysqlReachable || redisReachable || nodeId == props.getNodeId()) {
            status = "UP";
        } else {
            status = "DOWN";
        }

        String ysqlRole = (nodeId <= 3) ? "MASTER_TSERVER" : "TSERVER";
        String redisRole = (nodeId == 1 && !Boolean.TRUE.equals(simulatedDownNodes.get(1)))
                ? "MASTER"
                : (nodeId == 2 && Boolean.TRUE.equals(simulatedDownNodes.get(1)) ? "MASTER" : "REPLICA");

        int leaders = "UP".equals(status) ? defaultMetrics[nodeId - 1][3] : 0;
        int followers = "UP".equals(status) ? defaultMetrics[nodeId - 1][4] : 0;

        ClusterNodeItem item = new ClusterNodeItem(
                nodeId,
                hostname,
                ip,
                status,
                "UP".equals(status) ? uptimes[nodeId - 1] : "0d 0h 0m",
                "UP".equals(status) ? defaultMetrics[nodeId - 1][0] : 0,
                "UP".equals(status) ? defaultMetrics[nodeId - 1][1] : 0,
                "UP".equals(status) ? probeLatency : 0,
                new YsqlNodeStatus(ysqlPort, ysqlRole, leaders, followers),
                new RedisNodeStatus(
                        redisPort,
                        redisRole,
                        sentinelPort,
                        ("UP".equals(status) && (sentinelReachable || redisReachable || nodeId <= 2)) ? "UP" : "DOWN"
                ),
                Instant.now()
        );
        return new NodeProbeOutcome(item);
    }

    private record NodeProbeOutcome(ClusterNodeItem item) {}

    public ClusterNodeItem simulateFailure(int nodeId, boolean down) {
        if (nodeId < 1 || nodeId > 4) {
            throw new ResourceNotFoundException(
                    "Không tìm thấy Node ID: " + nodeId + " (hỗ trợ các node từ 1..4)",
                    "Node ID must be between 1 and 4"
            );
        }
        simulatedDownNodes.put(nodeId, down);
        cachedResponse = null;
        cachedAtNanos = 0L;
        return getClusterNodes().nodes().stream()
                .filter(n -> n.nodeId() == nodeId)
                .findFirst()
                .orElseThrow();
    }

    private boolean probePort(String host, int port, int timeoutMs) {
        try (Socket socket = new Socket()) {
            socket.connect(new InetSocketAddress(host, port), timeoutMs);
            return true;
        } catch (Exception ex) {
            return false;
        }
    }
}
