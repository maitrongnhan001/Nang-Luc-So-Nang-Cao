package vn.edu.ctu.distributed.common;

public class DuplicateResourceException extends RuntimeException {
    private final String messageEn;

    public DuplicateResourceException(String message) {
        super(message);
        this.messageEn = message;
    }

    public DuplicateResourceException(String messageVi, String messageEn) {
        super(messageVi != null && !messageVi.isBlank() ? messageVi : messageEn);
        this.messageEn = messageEn;
    }

    public String getMessageEn() {
        return messageEn;
    }
}
