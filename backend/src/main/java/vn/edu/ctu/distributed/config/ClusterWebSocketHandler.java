package vn.edu.ctu.distributed.config;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.handler.TextWebSocketHandler;
import vn.edu.ctu.distributed.service.ClusterMonitorService;
import vn.edu.ctu.distributed.web.dto.ClusterDtos.ClusterNodeItem;
import vn.edu.ctu.distributed.web.dto.ClusterDtos.ClusterNodesResponse;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicLong;

@Component
public class ClusterWebSocketHandler extends TextWebSocketHandler {

    private final Set<WebSocketSession> sessions = ConcurrentHashMap.newKeySet();
    private final ClusterMonitorService clusterMonitorService;
    private final ClusterNodeProperties props;
    private final StringRedisTemplate masterRedis;
    private final ObjectMapper objectMapper;
    private final AtomicLong fallbackDailyHits = new AtomicLong(1);

    public ClusterWebSocketHandler(
            ClusterMonitorService clusterMonitorService,
            ClusterNodeProperties props,
            @Qualifier("masterStringRedisTemplate") StringRedisTemplate masterRedis,
            ObjectMapper objectMapper
    ) {
        this.clusterMonitorService = clusterMonitorService;
        this.props = props;
        this.masterRedis = masterRedis;
        this.objectMapper = objectMapper;
    }

    @Override
    public void afterConnectionEstablished(WebSocketSession session) {
        sessions.add(session);
        incrementDailyAccessHit();
        syncOnlineCountToRedis();
        sendTelemetryToSession(session);
        broadcastTelemetry();
    }

    @Override
    protected void handleTextMessage(WebSocketSession session, TextMessage message) {
        String payload = message.getPayload();
        if (payload != null && payload.contains("HIT")) {
            incrementDailyAccessHit();
            broadcastTelemetry();
        }
    }

    @Override
    public void afterConnectionClosed(WebSocketSession session, CloseStatus status) {
        sessions.remove(session);
        syncOnlineCountToRedis();
        broadcastTelemetry();
    }

    @Scheduled(fixedDelay = 4000)
    public void scheduledBroadcast() {
        if (!sessions.isEmpty()) {
            broadcastTelemetry();
        }
    }

    public void broadcastTelemetry() {
        if (sessions.isEmpty()) {
            return;
        }
        String json = buildTelemetryJson();
        if (json == null) {
            return;
        }
        TextMessage msg = new TextMessage(json);
        for (WebSocketSession s : sessions) {
            if (s.isOpen()) {
                try {
                    synchronized (s) {
                        s.sendMessage(msg);
                    }
                } catch (Exception ignored) {
                    sessions.remove(s);
                }
            } else {
                sessions.remove(s);
            }
        }
    }

    private void sendTelemetryToSession(WebSocketSession session) {
        if (!session.isOpen()) {
            return;
        }
        String json = buildTelemetryJson();
        if (json == null) {
            return;
        }
        try {
            synchronized (session) {
                session.sendMessage(new TextMessage(json));
            }
        } catch (Exception ignored) {
        }
    }

    private long incrementDailyAccessHit() {
        long fallbackVal = fallbackDailyHits.incrementAndGet();
        try {
            Long val = masterRedis.opsForValue().increment(RedisDataSeeder.pageViewsKey());
            if (val != null) {
                return val;
            }
        } catch (Exception ignored) {
        }
        return fallbackVal;
    }

    private long getCurrentDailyHits() {
        try {
            String raw = masterRedis.opsForValue().get(RedisDataSeeder.pageViewsKey());
            if (raw != null) {
                return Long.parseLong(raw);
            }
        } catch (Exception ignored) {
        }
        return fallbackDailyHits.get();
    }

    private void syncOnlineCountToRedis() {
        try {
            masterRedis.opsForValue().set("ws:online:count", String.valueOf(sessions.size()));
        } catch (Exception ignored) {
        }
    }

    private String buildTelemetryJson() {
        try {
            ClusterNodesResponse cluster = clusterMonitorService.getClusterNodes();
            int masterNodeId = cluster.nodes().stream()
                    .filter(n -> "UP".equals(n.status()) && "MASTER".equals(n.redis().role()))
                    .map(ClusterNodeItem::nodeId)
                    .findFirst()
                    .orElse(props.getNodeId());

            Map<String, Object> payload = new LinkedHashMap<>();
            payload.put("type", "CLUSTER_TELEMETRY");
            payload.put("onlineUsers", Math.max(1, sessions.size()));
            payload.put("dailyHits", getCurrentDailyHits());
            payload.put("masterNodeId", masterNodeId);
            payload.put("activeNodeId", props.getNodeId());
            payload.put("cluster", cluster);
            payload.put("timestamp", Instant.now().toString());
            return objectMapper.writeValueAsString(payload);
        } catch (Exception e) {
            return null;
        }
    }
}
