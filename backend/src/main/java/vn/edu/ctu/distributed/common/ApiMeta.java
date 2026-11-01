package vn.edu.ctu.distributed.common;

import com.fasterxml.jackson.annotation.JsonInclude;

@JsonInclude(JsonInclude.Include.NON_NULL)
public record ApiMeta(
        String source,
        double latencyMs,
        int servedByNode
) {
    public static ApiMeta of(String source, long startNanos, int servedByNode) {
        double ms = Math.round(((System.nanoTime() - startNanos) / 1_000_000.0) * 100.0) / 100.0;
        return new ApiMeta(source, ms, servedByNode);
    }
}
