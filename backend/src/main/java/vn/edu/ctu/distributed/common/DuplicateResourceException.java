package vn.edu.ctu.distributed.common;

public class DuplicateResourceException extends RuntimeException {
    private final String messageEn;

    public DuplicateResourceException(String messageVi, String messageEn) {
        super(messageVi);
        this.messageEn = messageEn;
    }

    public String getMessageEn() {
        return messageEn;
    }
}
