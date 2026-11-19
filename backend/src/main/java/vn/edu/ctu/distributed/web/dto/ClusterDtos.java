package vn.edu.ctu.distributed.web.dto;

import java.time.Instant;
import java.util.List;

public final class ClusterDtos {

    private ClusterDtos() {}

    public record YsqlNodeStatus(
            int port,
            String role,
            int tabletLeaders,
            int tabletFollowers
    ) {}

    public record RedisNodeStatus(
            int port,
            String role,
            int sentinelPort,
            String sentinel
    ) {}

    public record ClusterNodeItem(
            int nodeId,
            String hostname,
            String tailscaleIp,
            String status,
            String uptime,
            int cpuPercent,
            int ramPercent,
            int latencyMs,
            YsqlNodeStatus ysql,
            RedisNodeStatus redis,
            Instant lastHeartbeat
    ) {}

    public record ClusterNodesResponse(
            int replicationFactor,
            int servedByNode,
            boolean clusterStable,
            List<ClusterNodeItem> nodes
    ) {}

    public record SimulateFailureRequest(
            boolean down
    ) {}
}
