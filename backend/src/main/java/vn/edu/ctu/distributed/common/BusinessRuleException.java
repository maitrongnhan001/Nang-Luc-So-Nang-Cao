package vn.edu.ctu.distributed.common;

public class BusinessRuleException extends RuntimeException {
    private final String messageEn;

    public BusinessRuleException(String messageVi, String messageEn) {
        super(messageVi);
        this.messageEn = messageEn;
    }

    public String getMessageEn() {
        return messageEn;
    }
}
