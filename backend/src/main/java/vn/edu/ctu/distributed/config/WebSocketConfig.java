package vn.edu.ctu.distributed.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.web.socket.config.annotation.EnableWebSocket;
import org.springframework.web.socket.config.annotation.WebSocketConfigurer;
import org.springframework.web.socket.config.annotation.WebSocketHandlerRegistry;

@Configuration
@EnableWebSocket
public class WebSocketConfig implements WebSocketConfigurer {

    private final ClusterWebSocketHandler clusterWebSocketHandler;

    public WebSocketConfig(ClusterWebSocketHandler clusterWebSocketHandler) {
        this.clusterWebSocketHandler = clusterWebSocketHandler;
    }

    @Override
    public void registerWebSocketHandlers(WebSocketHandlerRegistry registry) {
        registry.addHandler(clusterWebSocketHandler, "/ws/cluster")
                .setAllowedOriginPatterns("*");
    }
}
