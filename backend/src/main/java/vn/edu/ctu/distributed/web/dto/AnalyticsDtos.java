package vn.edu.ctu.distributed.web.dto;

import java.math.BigDecimal;
import java.util.List;

public final class AnalyticsDtos {

    private AnalyticsDtos() {}

    public record HourlyViewItem(
            String hour,
            long views
    ) {}

    public record AnalyticsStatsResponse(
            long pageViewsToday,
            long uniqueVisitorsToday,
            long totalStudents,
            BigDecimal averageGpa,
            long cacheHits,
            long cacheMisses,
            double hitRatio,
            List<HourlyViewItem> hourlyViews
    ) {}

    public record OnlineUserItem(
            String studentId,
            String fullName,
            String deptName,
            int minutesAgo
    ) {}

    public record OnlinePresenceResponse(
            long count,
            List<OnlineUserItem> users
    ) {}

    public record LeaderboardItem(
            int rank,
            String studentId,
            String fullName,
            String deptName,
            BigDecimal gpa,
            BigDecimal gpaTrend
    ) {}

    public record LeaderboardResponse(
            List<LeaderboardItem> items
    ) {}
}
