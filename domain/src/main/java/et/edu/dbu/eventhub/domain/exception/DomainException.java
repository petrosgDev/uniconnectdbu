package et.edu.dbu.eventhub.domain.exception;

/**
 * Base exception for domain and business-rule failures across UniConnect DBU.
 */
public abstract class DomainException extends RuntimeException {

    protected DomainException(String message) {
        super(message);
    }

    protected DomainException(String message, Throwable cause) {
        super(message, cause);
    }
}
