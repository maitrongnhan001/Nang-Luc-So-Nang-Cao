package vn.edu.ctu.distributed.web.controller;

import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import vn.edu.ctu.distributed.common.ApiResponse;
import vn.edu.ctu.distributed.service.ClusterMonitorService;
import vn.edu.ctu.distributed.web.dto.ClusterDtos.*;

@RestController
@RequestMapping("/api/cluster")
public class ClusterController {

    private final ClusterMonitorService clusterMonitorService;

    public ClusterController(ClusterMonitorService clusterMonitorService) {
        this.clusterMonitorService = clusterMonitorService;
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
        return ApiResponse.ok(clusterMonitorService.simulateFailure(nodeId, request.down()));
    }
}
