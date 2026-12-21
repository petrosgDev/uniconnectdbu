package et.edu.dbu.eventhub.domain.exception;

/**
 * Thrown when an optional external integration (Clerk or UploadThing) is not configured.
 */
public class ServiceUnavailableException extends DomainException {

    public ServiceUnavailableException(String message) {
        super(message);
    }
}
