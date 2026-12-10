package vn.edu.ctu.distributed.config;

import io.lettuce.core.ClientOptions;
import io.lettuce.core.ReadFrom;
import io.lettuce.core.SocketOptions;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Primary;
import org.springframework.data.redis.connection.RedisConnectionFactory;
import org.springframework.data.redis.connection.RedisSentinelConfiguration;
import org.springframework.data.redis.connection.RedisStandaloneConfiguration;
import org.springframework.data.redis.connection.lettuce.LettuceClientConfiguration;
import org.springframework.data.redis.connection.lettuce.LettuceConnectionFactory;
import org.springframework.data.redis.core.StringRedisTemplate;

import java.time.Duration;

@Configuration
public class RedisConfig {

    private static final Logger log = LoggerFactory.getLogger(RedisConfig.class);

    @Bean
    @Primary
    public RedisConnectionFactory redisConnectionFactory(ClusterNodeProperties props) {
        String activeNodeIp = (props.getCluster().getRedisHost() != null && !props.getCluster().getRedisHost().isBlank())
                ? props.getCluster().getRedisHost()
                : "127.0.0.1";
        int redisPort = props.getCluster().getRedisPort();

        LettuceClientConfiguration.LettuceClientConfigurationBuilder clientConfigBuilder = LettuceClientConfiguration.builder()
                .commandTimeout(Duration.ofMillis(1500))
                .clientOptions(ClientOptions.builder()
                        .socketOptions(SocketOptions.builder()
                                .connectTimeout(Duration.ofMillis(1200))
                                .build())
                        .build());

        if (props.getCluster().isUseSentinel()) {
            clientConfigBuilder.readFrom(ReadFrom.REPLICA_PREFERRED);
            int sentinelPort = props.getCluster().getRedisSentinelPort();
            RedisSentinelConfiguration sentinelConfig = new RedisSentinelConfiguration()
                    .master(props.getCluster().getRedisMasterName());
            for (String ip : props.getAllNodeIpsOrderedByActiveNode()) {
                sentinelConfig.sentinel(ip, sentinelPort);
            }
            log.info("🚀 [Node {}] Connecting to Redis via Sentinel (:{} - master={})",
                    props.getNodeId(), sentinelPort, props.getCluster().getRedisMasterName());
            return new LettuceConnectionFactory(sentinelConfig, clientConfigBuilder.build());
        }

        // Particular Node Direct Binding: connects to this node's Redis instance (or Node 1 Master for write operations)
        log.info("🚀 [Node {}] Connecting to particular Redis node at {}:{}",
                props.getNodeId(), activeNodeIp, redisPort);
        RedisStandaloneConfiguration standalone = new RedisStandaloneConfiguration(activeNodeIp, redisPort);
        return new LettuceConnectionFactory(standalone, clientConfigBuilder.build());
    }

    @Bean(name = "masterStringRedisTemplate")
    public StringRedisTemplate masterStringRedisTemplate(ClusterNodeProperties props) {
        String masterIp = (props.getCluster().getRedisHost() != null && !props.getCluster().getRedisHost().isBlank())
                ? props.getCluster().getRedisHost()
                : "127.0.0.1";
        int redisPort = props.getCluster().getRedisPort();
        LettuceClientConfiguration clientConfig = LettuceClientConfiguration.builder()
                .commandTimeout(Duration.ofMillis(1500))
                .clientOptions(ClientOptions.builder()
                        .socketOptions(SocketOptions.builder()
                                .connectTimeout(Duration.ofMillis(1200))
                                .build())
                        .build())
                .build();
        RedisStandaloneConfiguration masterConfig = new RedisStandaloneConfiguration(masterIp, redisPort);
        LettuceConnectionFactory factory = new LettuceConnectionFactory(masterConfig, clientConfig);
        factory.afterPropertiesSet();
        return new StringRedisTemplate(factory);
    }

    @Bean
    @Primary
    public StringRedisTemplate stringRedisTemplate(RedisConnectionFactory redisConnectionFactory) {
        return new StringRedisTemplate(redisConnectionFactory);
    }
}
