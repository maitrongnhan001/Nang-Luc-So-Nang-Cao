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

    private boolean isEnglish(HttpServletRequest request) {
        String lang = request.getHeader("Accept-Language");
        return lang != null && lang.toLowerCase().startsWith("en");
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ApiResponse<Void>> handleValidation(
            MethodArgumentNotValidException ex, HttpServletRequest request) {
        List<ApiError.FieldErrorDetail> details = ex.getBindingResult().getFieldErrors().stream()
                .map(err -> new ApiError.FieldErrorDetail(err.getField(), err.getDefaultMessage()))
                .toList();
        String msg = isEnglish(request) ? "Invalid request payload" : "Dữ liệu không hợp lệ";
        return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                .body(ApiResponse.fail(new ApiError("VALIDATION_FAILED", msg, details)));
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<ApiResponse<Void>> handleUnreadable(
            HttpMessageNotReadableException ex, HttpServletRequest request) {
        String msg = isEnglish(request)
                ? "Malformed JSON or unknown field in request"
                : "Định dạng JSON không hợp lệ hoặc chứa trường không được phép";
        return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                .body(ApiResponse.fail(new ApiError("VALIDATION_FAILED", msg, null)));
    }

    @ExceptionHandler(ResourceNotFoundException.class)
    public ResponseEntity<ApiResponse<Void>> handleNotFound(
            ResourceNotFoundException ex, HttpServletRequest request) {
        String msg = isEnglish(request) ? ex.getMessageEn() : ex.getMessage();
        return ResponseEntity.status(HttpStatus.NOT_FOUND)
                .body(ApiResponse.fail(new ApiError("NOT_FOUND", msg, null)));
    }

    @ExceptionHandler({DuplicateResourceException.class, DataIntegrityViolationException.class})
    public ResponseEntity<ApiResponse<Void>> handleConflict(
            Exception ex, HttpServletRequest request) {
        String msg;
        if (ex instanceof DuplicateResourceException dup) {
            msg = isEnglish(request) ? dup.getMessageEn() : dup.getMessage();
        } else {
            msg = isEnglish(request) ? "Resource conflict or duplicate key" : "Dữ liệu bị trùng lặp hoặc xung đột ràng buộc";
        }
        return ResponseEntity.status(HttpStatus.CONFLICT)
                .body(ApiResponse.fail(new ApiError("CONFLICT", msg, null)));
    }

    @ExceptionHandler(BusinessRuleException.class)
    public ResponseEntity<ApiResponse<Void>> handleBusinessRule(
            BusinessRuleException ex, HttpServletRequest request) {
        String msg = isEnglish(request) ? ex.getMessageEn() : ex.getMessage();
        return ResponseEntity.status(HttpStatus.UNPROCESSABLE_ENTITY)
                .body(ApiResponse.fail(new ApiError("BUSINESS_RULE_VIOLATION", msg, null)));
    }

    @ExceptionHandler(DataAccessException.class)
    public ResponseEntity<ApiResponse<Void>> handleDatabaseUnavailable(
            DataAccessException ex, HttpServletRequest request) {
        log.error("YugabyteDB cluster access error: {}", ex.getMessage());
        String msg = isEnglish(request)
                ? "Distributed YugabyteDB database cluster is temporarily unreachable"
                : "Cụm cơ sở dữ liệu phân tán YugabyteDB tạm thời không thể kết nối";
        return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                .body(ApiResponse.fail(new ApiError("DB_UNAVAILABLE", msg, null)));
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<ApiResponse<Void>> handleGeneric(
            Exception ex, HttpServletRequest request) {
        log.error("Unexpected internal error", ex);
        String msg = isEnglish(request) ? "Internal server error" : "Lỗi hệ thống nội bộ";
        return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .body(ApiResponse.fail(new ApiError("INTERNAL_ERROR", msg, null)));
    }
}
