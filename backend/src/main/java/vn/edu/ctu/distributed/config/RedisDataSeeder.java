package vn.edu.ctu.distributed.config;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.annotation.Order;
import org.springframework.data.redis.core.StringRedisTemplate;
import vn.edu.ctu.distributed.domain.Student;
import vn.edu.ctu.distributed.repository.StudentRepository;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

@Configuration
public class RedisDataSeeder {

    private static final Logger log = LoggerFactory.getLogger(RedisDataSeeder.class);

    public static final String KEY_LEADERBOARD = "leaderboard:gpa:global";
    public static final String KEY_ONLINE_USERS = "presence:online_users";
    public static final String KEY_CACHE_HITS = "stats:cache_hits";
    public static final String KEY_CACHE_MISSES = "stats:cache_misses";

    public static String pageViewsKey() {
        return "stats:page_views:" + LocalDate.now();
    }

    public static String uniqueVisitorsKey() {
        return "stats:unique_visitors:" + LocalDate.now();
    }

    public static String hourlyViewsKey() {
        return "stats:hourly_views:" + LocalDate.now();
    }

    @Bean
    @Order(2)
    public ApplicationRunner seedRedisInitialData(
            ClusterNodeProperties props,
            StudentRepository studentRepository,
            @Qualifier("masterStringRedisTemplate") StringRedisTemplate masterRedis
    ) {
        return args -> {
            if (!props.getMigration().isSeedInitialData()) {
                log.info("⏩ [Node {}] Redis initial data seed skipped (app.migration.seed-initial-data=false)", props.getNodeId());
                return;
            }

            try {
                List<Student> students = studentRepository.findAll();
                for (Student s : students) {
                    if (s.getGpa() != null) {
                        masterRedis.opsForZSet().add(KEY_LEADERBOARD, s.getStudentId(), s.getGpa().doubleValue());
                    }
                }

                long nowMinutes = System.currentTimeMillis() / 60_000L;
                masterRedis.opsForZSet().add(KEY_ONLINE_USERS, "SV20210038", nowMinutes - 1);
                masterRedis.opsForZSet().add(KEY_ONLINE_USERS, "SV20210011", nowMinutes - 1);
                masterRedis.opsForZSet().add(KEY_ONLINE_USERS, "SV20210001", nowMinutes - 2);
                masterRedis.opsForZSet().add(KEY_ONLINE_USERS, "SV20210017", nowMinutes - 3);
                masterRedis.opsForZSet().add(KEY_ONLINE_USERS, "SV20210042", nowMinutes - 5);

                if (Boolean.FALSE.equals(masterRedis.hasKey(pageViewsKey()))) {
                    masterRedis.opsForValue().set(pageViewsKey(), "24856");
                }
                if (Boolean.FALSE.equals(masterRedis.hasKey(uniqueVisitorsKey()))) {
                    masterRedis.opsForValue().set(uniqueVisitorsKey(), "1245");
                }
                if (Boolean.FALSE.equals(masterRedis.hasKey(KEY_CACHE_HITS))) {
                    masterRedis.opsForValue().set(KEY_CACHE_HITS, "920");
                }
                if (Boolean.FALSE.equals(masterRedis.hasKey(KEY_CACHE_MISSES))) {
                    masterRedis.opsForValue().set(KEY_CACHE_MISSES, "80");
                }

                Map<String, String> hourly = Map.of(
                        "07:00", "1240",
                        "08:00", "2850",
                        "09:00", "3620",
                        "10:00", "4180",
                        "11:00", "2940",
                        "13:00", "3150",
                        "14:00", "3890",
                        "15:00", "2986"
                );
                masterRedis.opsForHash().putAll(hourlyViewsKey(), hourly);

                log.info("✅ [Node {}] Seeded Redis ZSET Leaderboard ({} students), Online Presence & Realtime Counters",
                        props.getNodeId(), students.size());
            } catch (Exception ex) {
                log.warn("⚠️ [Node {}] Redis seed skipped (Redis unavailable, will fallback to YugabyteDB): {}",
                        props.getNodeId(), ex.getMessage());
            }
        };
    }
}
