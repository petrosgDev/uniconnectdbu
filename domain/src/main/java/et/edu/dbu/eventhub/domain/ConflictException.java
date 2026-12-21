package et.edu.dbu.eventhub.domain;

/**
 * Thrown when an operation conflicts with existing unique state (such as duplicate email).
 */
public class ConflictException extends DomainException {

    public ConflictException(String message) {
        super(message);
    }
}
