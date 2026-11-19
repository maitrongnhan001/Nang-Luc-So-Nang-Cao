package vn.edu.ctu.distributed.common;

public class ResourceNotFoundException extends RuntimeException {
    private final String messageEn;

    public ResourceNotFoundException(String message) {
        super(message);
        this.messageEn = message;
    }

    public ResourceNotFoundException(String messageVi, String messageEn) {
        super(messageVi != null && !messageVi.isBlank() ? messageVi : messageEn);
        this.messageEn = messageEn;
    }

    public String getMessageEn() {
        return messageEn;
    }
}
