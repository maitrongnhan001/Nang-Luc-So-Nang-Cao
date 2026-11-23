package vn.edu.ctu.distributed.common;

import org.springframework.http.HttpStatus;
import org.springframework.lang.NonNull;

/**
 * Exception representing AI Agent availability, upstream CLI execution, timeout, or rate-limit errors.
 */
public class AgentServiceException extends RuntimeException {

    private final @NonNull HttpStatus status;
    private final String errorCode;
    private final String messageEn;

    public AgentServiceException(HttpStatus status, String errorCode, String messageVi, String messageEn) {
        super(messageVi != null && !messageVi.isBlank() ? messageVi : messageEn);
        this.status = status != null ? status : HttpStatus.INTERNAL_SERVER_ERROR;
        this.errorCode = errorCode;
        this.messageEn = (messageEn != null && !messageEn.isBlank()) ? messageEn : getMessage();
    }

    public @NonNull HttpStatus getStatus() {
        return status;
    }

    public String getErrorCode() {
        return errorCode;
    }

    public String getMessageEn() {
        return messageEn;
    }

    public String localizedMessage(boolean english) {
        return english ? messageEn : getMessage();
    }
}
