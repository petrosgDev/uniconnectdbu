package et.edu.dbu.eventhub.domain.exception;

/**
 * Thrown when input fields violate domain validation constraints.
 */
public class ValidationException extends DomainException {

    public ValidationException(String message) {
        super(message);
    }
}
