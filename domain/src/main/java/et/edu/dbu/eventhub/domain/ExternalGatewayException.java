package et.edu.dbu.eventhub.domain;

/**
 * Thrown when an upstream external provider call fails.
 */
public class ExternalGatewayException extends DomainException {

    public ExternalGatewayException(String message, Throwable cause) {
        super(message, cause);
    }
}
