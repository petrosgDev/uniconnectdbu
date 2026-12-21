package et.edu.dbu.eventhub.domain.exception;

/**
 * Thrown when an authenticated account is not permitted to perform a requested action.
 */
public class ForbiddenException extends DomainException {

    public ForbiddenException(String message) {
        super(message);
    }
}
