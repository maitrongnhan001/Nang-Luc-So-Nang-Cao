package vn.edu.ctu.distributed.common;

public class ResourceNotFoundException extends RuntimeException {
    private final String messageEn;

    public ResourceNotFoundException(String messageVi, String messageEn) {
        super(messageVi);
        this.messageEn = messageEn;
    }

    public String getMessageEn() {
        return messageEn;
    }
}
