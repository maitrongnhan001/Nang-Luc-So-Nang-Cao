package vn.edu.ctu.distributed.service;

import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.ZSetOperations;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.ctu.distributed.common.ApiMeta;
import vn.edu.ctu.distributed.config.ClusterNodeProperties;
import vn.edu.ctu.distributed.config.RedisDataSeeder;
import vn.edu.ctu.distributed.domain.Student;
import vn.edu.ctu.distributed.repository.StudentRepository;
import vn.edu.ctu.distributed.web.dto.AnalyticsDtos.*;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
public class AnalyticsService {

    private final StudentRepository studentRepository;
    private final StringRedisTemplate localRedis;
    private final StringRedisTemplate masterRedis;
    private final ClusterNodeProperties props;

    public AnalyticsService(
            StudentRepository studentRepository,
            StringRedisTemplate localRedis,
            @Qualifier("masterStringRedisTemplate") StringRedisTemplate masterRedis,
            ClusterNodeProperties props
    ) {
        this.studentRepository = studentRepository;
        this.localRedis = localRedis;
        this.masterRedis = masterRedis;
        this.props = props;
    }

    public record CachedResult<T>(T data, ApiMeta meta) {}

    @Transactional(readOnly = true)
    public CachedResult<AnalyticsStatsResponse> getStats() {
        long start = System.nanoTime();
        String source = "REDIS";

        long pageViews = 24856L;
        long uniqueVisitors = 1245L;
        long hits = 920L;
        long misses = 80L;
        List<HourlyViewItem> hourly = new ArrayList<>();

        try {
            Long incrViews = masterRedis.opsForValue().increment(RedisDataSeeder.pageViewsKey());
            if (incrViews != null) {
                pageViews = incrViews;
            }
            String uvStr = localRedis.opsForValue().get(RedisDataSeeder.uniqueVisitorsKey());
            if (uvStr != null) {
                uniqueVisitors = Long.parseLong(uvStr);
            }
            String hitStr = localRedis.opsForValue().get(RedisDataSeeder.KEY_CACHE_HITS);
            if (hitStr != null) {
                hits = Long.parseLong(hitStr);
            }
            String missStr = localRedis.opsForValue().get(RedisDataSeeder.KEY_CACHE_MISSES);
            if (missStr != null) {
                misses = Long.parseLong(missStr);
            }

            Map<Object, Object> rawHourly = localRedis.opsForHash().entries(RedisDataSeeder.hourlyViewsKey());
            if (!rawHourly.isEmpty()) {
                hourly = rawHourly.entrySet().stream()
                        .map(e -> new HourlyViewItem(String.valueOf(e.getKey()), Long.parseLong(String.valueOf(e.getValue()))))
                        .sorted(Comparator.comparing(HourlyViewItem::hour))
                        .toList();
            }
        } catch (Exception ex) {
            source = "YUGABYTE";
        }

        if (hourly.isEmpty()) {
            hourly = List.of(
                    new HourlyViewItem("07:00", 1240),
                    new HourlyViewItem("08:00", 2850),
                    new HourlyViewItem("09:00", 3620),
                    new HourlyViewItem("10:00", 4180),
                    new HourlyViewItem("11:00", 2940),
                    new HourlyViewItem("13:00", 3150),
                    new HourlyViewItem("14:00", 3890),
                    new HourlyViewItem("15:00", 2986)
            );
        }

        long totalStudents = studentRepository.count();
        Double avgRaw = studentRepository.computeAverageGpa();
        BigDecimal avgGpa = avgRaw != null ? BigDecimal.valueOf(avgRaw).setScale(2, RoundingMode.HALF_UP) : BigDecimal.ZERO;
        double hitRatio = (hits + misses) > 0
                ? Math.round(((double) hits / (hits + misses)) * 100.0) / 100.0
                : 0.92;

        AnalyticsStatsResponse dto = new AnalyticsStatsResponse(
                pageViews,
                uniqueVisitors,
                totalStudents,
                avgGpa,
                hits,
                misses,
                hitRatio,
                hourly
        );
        return new CachedResult<>(dto, ApiMeta.of(source, start, props.getNodeId()));
    }

    @Transactional(readOnly = true)
    public CachedResult<OnlinePresenceResponse> getOnlineUsers() {
        long start = System.nanoTime();
        String source = "REDIS";
        List<OnlineUserItem> users = new ArrayList<>();

        Map<String, Student> studentMap = studentRepository.findAll().stream()
                .collect(Collectors.toMap(Student::getStudentId, Function.identity()));

        try {
            Set<ZSetOperations.TypedTuple<String>> tuples = localRedis.opsForZSet()
                    .reverseRangeWithScores(RedisDataSeeder.KEY_ONLINE_USERS, 0, 19);
            if (tuples != null && !tuples.isEmpty()) {
                long nowMin = System.currentTimeMillis() / 60_000L;
                for (ZSetOperations.TypedTuple<String> t : tuples) {
                    String sid = t.getValue();
                    if (sid == null) continue;
                    Student s = studentMap.get(sid);
                    Double rawScore = t.getScore();
                    int mins = rawScore != null ? Math.max(1, (int) (nowMin - rawScore.longValue())) : 1;
                    if (mins > 30) mins = 2;
                    users.add(new OnlineUserItem(
                            sid,
                            s != null ? s.getFullName() : sid,
                            s != null ? s.getDepartment().getDeptName() : "Công nghệ Thông tin",
                            mins
                    ));
                }
            }
        } catch (Exception ex) {
            source = "YUGABYTE";
        }

        if (users.isEmpty()) {
            users = List.of(
                    buildFallbackOnlineUser(studentMap, "SV20210038", "Lê Quỳnh Chi", "Kỹ thuật", 1),
                    buildFallbackOnlineUser(studentMap, "SV20210011", "Vũ Thanh Tâm", "Kinh tế", 1),
                    buildFallbackOnlineUser(studentMap, "SV20210001", "Nguyễn Minh Anh", "Công nghệ Thông tin", 2),
                    buildFallbackOnlineUser(studentMap, "SV20210017", "Trần Hoàng Nam", "Kinh tế", 3),
                    buildFallbackOnlineUser(studentMap, "SV20210042", "Phạm Đức Huy", "Công nghệ Thông tin", 5)
            );
        }

        return new CachedResult<>(
                new OnlinePresenceResponse(users.size(), users),
                ApiMeta.of(source, start, props.getNodeId())
        );
    }

    public CachedResult<LeaderboardResponse> getLeaderboard(int top) {
        return getLeaderboard(null, top);
    }

    @Transactional(readOnly = true)
    public CachedResult<LeaderboardResponse> getLeaderboard(Integer deptId, int top) {
        long start = System.nanoTime();
        int safeTop = Math.min(Math.max(top, 1), 50);
        String source = "REDIS";
        List<LeaderboardItem> items = new ArrayList<>();

        if (deptId != null) {
            source = "YUGABYTE";
            List<Student> deptTopStudents = studentRepository
                    .findByDepartment_DeptIdOrderByGpaDesc(deptId, PageRequest.of(0, safeTop));
            int rank = 1;
            for (Student s : deptTopStudents) {
                items.add(new LeaderboardItem(
                        rank++,
                        s.getStudentId(),
                        s.getFullName(),
                        s.getDepartment().getDeptName(),
                        s.getGpa(),
                        s.getGpaTrend() != null ? s.getGpaTrend() : BigDecimal.ZERO
                ));
            }
            return new CachedResult<>(
                    new LeaderboardResponse(items),
                    ApiMeta.of(source, start, props.getNodeId())
            );
        }

        Map<String, Student> studentMap = studentRepository.findAll().stream()
                .collect(Collectors.toMap(Student::getStudentId, Function.identity()));

        try {
            Set<ZSetOperations.TypedTuple<String>> zset = localRedis.opsForZSet()
                    .reverseRangeWithScores(RedisDataSeeder.KEY_LEADERBOARD, 0, safeTop - 1);
            if (zset != null && !zset.isEmpty()) {
                int rank = 1;
                for (ZSetOperations.TypedTuple<String> tuple : zset) {
                    String sid = tuple.getValue();
                    if (sid == null) continue;
                    Student s = studentMap.get(sid);
                    if (s != null && s.getGpa() != null) {
                        Double rawScore = tuple.getScore();
                        BigDecimal gpa = (rawScore != null && !Double.isNaN(rawScore))
                                ? BigDecimal.valueOf(rawScore).setScale(2, RoundingMode.HALF_UP)
                                : s.getGpa();
                        items.add(new LeaderboardItem(
                                rank++,
                                s.getStudentId(),
                                s.getFullName(),
                                s.getDepartment().getDeptName(),
                                gpa,
                                s.getGpaTrend() != null ? s.getGpaTrend() : BigDecimal.ZERO
                        ));
                    } else if (s != null && s.getGpa() == null) {
                        try {
                            masterRedis.opsForZSet().remove(RedisDataSeeder.KEY_LEADERBOARD, sid);
                        } catch (Exception ignored) {}
                    }
                }
            }
        } catch (Exception ex) {
            source = "YUGABYTE";
        }

        if (items.isEmpty()) {
            source = "YUGABYTE";
            List<Student> topStudents = studentRepository.findAllByOrderByGpaDesc(PageRequest.of(0, safeTop));
            int rank = 1;
            for (Student s : topStudents) {
                items.add(new LeaderboardItem(
                        rank++,
                        s.getStudentId(),
                        s.getFullName(),
                        s.getDepartment().getDeptName(),
                        s.getGpa(),
                        s.getGpaTrend() != null ? s.getGpaTrend() : BigDecimal.ZERO
                ));
            }
        }

        return new CachedResult<>(
                new LeaderboardResponse(items),
                ApiMeta.of(source, start, props.getNodeId())
        );
    }

    private OnlineUserItem buildFallbackOnlineUser(
            Map<String, Student> map, String sid, String defaultName, String defaultDept, int mins) {
        Student s = Optional.ofNullable(map.get(sid)).orElse(null);
        return new OnlineUserItem(
                sid,
                s != null ? s.getFullName() : defaultName,
                s != null ? s.getDepartment().getDeptName() : defaultDept,
                mins
        );
    }
}
