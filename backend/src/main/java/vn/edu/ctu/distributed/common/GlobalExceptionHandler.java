package vn.edu.ctu.distributed.common;

import jakarta.servlet.http.HttpServletRequest;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataAccessException;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

import java.util.List;

@RestControllerAdvice
public class GlobalExceptionHandler {

    private static final Logger log = LoggerFactory.getLogger(GlobalExceptionHandler.class);

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ApiResponse<Void>> handleValidation(
            MethodArgumentNotValidException ex, HttpServletRequest request) {
        List<ApiError.FieldErrorDetail> details = ex.getBindingResult().getFieldErrors().stream()
                .map(err -> new ApiError.FieldErrorDetail(err.getField(), err.getDefaultMessage()))
                .toList();
        return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                .body(ApiResponse.fail(new ApiError("VALIDATION_FAILED", (details != null && !details.isEmpty()) ? details.get(0).message() : "Dữ liệu yêu cầu không hợp lệ", details)));
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<ApiResponse<Void>> handleUnreadable(
            HttpMessageNotReadableException ex, HttpServletRequest request) {
        return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                .body(ApiResponse.fail(new ApiError("VALIDATION_FAILED", "Dữ liệu JSON gửi lên không đúng định dạng hoặc có trường không hợp lệ", null)));
    }

    @ExceptionHandler(ResourceNotFoundException.class)
    public ResponseEntity<ApiResponse<Void>> handleNotFound(
            ResourceNotFoundException ex, HttpServletRequest request) {
        return ResponseEntity.status(HttpStatus.NOT_FOUND)
                .body(ApiResponse.fail(new ApiError("NOT_FOUND", ex.getMessage(), null)));
    }

    @ExceptionHandler({DuplicateResourceException.class, DataIntegrityViolationException.class})
    public ResponseEntity<ApiResponse<Void>> handleConflict(
            Exception ex, HttpServletRequest request) {
        String msg = ex instanceof DuplicateResourceException dup ? dup.getMessage() : "Dữ liệu bị trùng lặp hoặc vi phạm ràng buộc dữ liệu";
        return ResponseEntity.status(HttpStatus.CONFLICT)
                .body(ApiResponse.fail(new ApiError("CONFLICT", msg, null)));
    }

    @ExceptionHandler(BusinessRuleException.class)
    public ResponseEntity<ApiResponse<Void>> handleBusinessRule(
            BusinessRuleException ex, HttpServletRequest request) {
        boolean english = isEnglish(request);
        String msg = english && ex.getMessageEn() != null ? ex.getMessageEn() : ex.getMessage();
        return ResponseEntity.status(HttpStatus.UNPROCESSABLE_ENTITY)
                .body(ApiResponse.fail(new ApiError("BUSINESS_RULE_VIOLATION", msg, null)));
    }

    @ExceptionHandler(AgentServiceException.class)
    public ResponseEntity<ApiResponse<Void>> handleAgentError(
            AgentServiceException ex, HttpServletRequest request) {
        return ResponseEntity.status(ex.getStatus())
                .body(ApiResponse.fail(new ApiError(ex.getErrorCode(), ex.localizedMessage(isEnglish(request)), null)));
    }

    private boolean isEnglish(HttpServletRequest request) {
        String lang = request.getHeader("Accept-Language");
        return lang != null && lang.trim().toLowerCase().startsWith("en");
    }

    @ExceptionHandler(DataAccessException.class)
    public ResponseEntity<ApiResponse<Void>> handleDatabaseUnavailable(
            DataAccessException ex, HttpServletRequest request) {
        // Many SQL errors (missing column, bad SQL, constraint) are DataAccessException —
        // do not always tell the client the cluster is unreachable.
        Throwable root = ex;
        while (root.getCause() != null && root.getCause() != root) {
            root = root.getCause();
        }
        String detail = root.getMessage() != null ? root.getMessage() : ex.getMessage();
        log.error("Database access error: {}", detail, ex);

        String lower = detail != null ? detail.toLowerCase() : "";
        boolean likelyDown = lower.contains("connection")
                || lower.contains("connect")
                || lower.contains("timeout")
                || lower.contains("refused")
                || lower.contains("i/o error")
                || lower.contains("the connection attempt failed");

        String clientMsg = likelyDown
                ? "Không thể kết nối đến cụm cơ sở dữ liệu YugabyteDB phân tán"
                : "Lỗi truy vấn cơ sở dữ liệu. Vui lòng thử lại hoặc liên hệ quản trị viên.";
        String code = likelyDown ? "DB_UNAVAILABLE" : "DB_ERROR";
        return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                .body(ApiResponse.fail(new ApiError(code, clientMsg, null)));
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<ApiResponse<Void>> handleGeneric(
            Exception ex, HttpServletRequest request) {
        log.error("Unexpected internal error", ex);
        return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .body(ApiResponse.fail(new ApiError("INTERNAL_ERROR", "Lỗi máy chủ nội bộ. Vui lòng thử lại sau.", null)));
    }
}
