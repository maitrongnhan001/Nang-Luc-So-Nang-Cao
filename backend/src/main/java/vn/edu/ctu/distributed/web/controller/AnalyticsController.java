package vn.edu.ctu.distributed.web.controller;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import vn.edu.ctu.distributed.common.ApiResponse;
import vn.edu.ctu.distributed.service.AnalyticsService;
import vn.edu.ctu.distributed.web.dto.AnalyticsDtos.*;

@RestController
@RequestMapping("/api/analytics")
public class AnalyticsController {

    private final AnalyticsService analyticsService;

    public AnalyticsController(AnalyticsService analyticsService) {
        this.analyticsService = analyticsService;
    }

    @GetMapping("/stats")
    public ApiResponse<AnalyticsStatsResponse> getStats() {
        var res = analyticsService.getStats();
        return ApiResponse.ok(res.data(), res.meta());
    }

    @GetMapping("/online")
    public ApiResponse<OnlinePresenceResponse> getOnlineUsers() {
        var res = analyticsService.getOnlineUsers();
        return ApiResponse.ok(res.data(), res.meta());
    }

    @GetMapping("/leaderboard")
    public ApiResponse<LeaderboardResponse> getLeaderboard(
            @RequestParam(required = false) Integer deptId,
            @RequestParam(defaultValue = "10") int top
    ) {
        var res = analyticsService.getLeaderboard(deptId, top);
        return ApiResponse.ok(res.data(), res.meta());
    }
}
