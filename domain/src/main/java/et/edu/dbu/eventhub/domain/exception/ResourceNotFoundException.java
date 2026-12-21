package et.edu.dbu.eventhub.domain.exception;

/**
 * Thrown when a requested domain entity cannot be located.
 */
public class ResourceNotFoundException extends DomainException {

    public ResourceNotFoundException(String message) {
        super(message);
    }
}
