package vn.edu.ctu.distributed.common;

import com.fasterxml.jackson.annotation.JsonInclude;

import java.util.List;

@JsonInclude(JsonInclude.Include.NON_NULL)
public record ApiError(
        String code,
        String message,
        List<FieldErrorDetail> details
) {
    public record FieldErrorDetail(String field, String message) {}
}
