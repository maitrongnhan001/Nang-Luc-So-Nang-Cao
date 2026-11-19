package vn.edu.ctu.distributed.common;

public class BusinessRuleException extends RuntimeException {
    private final String messageEn;

    public BusinessRuleException(String message) {
        super(message);
        this.messageEn = message;
    }

    public BusinessRuleException(String messageVi, String messageEn) {
        super(messageVi != null && !messageVi.isBlank() ? messageVi : messageEn);
        this.messageEn = messageEn;
    }

    public String getMessageEn() {
        return messageEn;
    }
}
