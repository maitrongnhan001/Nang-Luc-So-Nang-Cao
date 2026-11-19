package vn.edu.ctu.distributed.web.controller;

import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import vn.edu.ctu.distributed.common.ApiResponse;
import vn.edu.ctu.distributed.config.ClusterWebSocketHandler;
import vn.edu.ctu.distributed.service.ClusterMonitorService;
import vn.edu.ctu.distributed.web.dto.ClusterDtos.*;

@RestController
@RequestMapping("/api/cluster")
public class ClusterController {

    private final ClusterMonitorService clusterMonitorService;
    private final ClusterWebSocketHandler webSocketHandler;

    public ClusterController(ClusterMonitorService clusterMonitorService, ClusterWebSocketHandler webSocketHandler) {
        this.clusterMonitorService = clusterMonitorService;
        this.webSocketHandler = webSocketHandler;
    }

    @GetMapping("/nodes")
    public ApiResponse<ClusterNodesResponse> getClusterNodes() {
        return ApiResponse.ok(clusterMonitorService.getClusterNodes());
    }

    @PostMapping("/nodes/{nodeId}/simulate-failure")
    public ApiResponse<ClusterNodeItem> simulateFailure(
            @PathVariable int nodeId,
            @Valid @RequestBody SimulateFailureRequest request
    ) {
        ClusterNodeItem updated = clusterMonitorService.simulateFailure(nodeId, request.down());
        webSocketHandler.broadcastTelemetry();
        return ApiResponse.ok(updated);
    }
}
