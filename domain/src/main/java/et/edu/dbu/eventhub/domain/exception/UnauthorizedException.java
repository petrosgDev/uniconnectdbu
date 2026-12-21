package et.edu.dbu.eventhub.domain.exception;

/**
 * Thrown when authentication credentials or session tokens are missing, invalid, or expired.
 */
public class UnauthorizedException extends DomainException {

    public UnauthorizedException(String message) {
        super(message);
    }
}
