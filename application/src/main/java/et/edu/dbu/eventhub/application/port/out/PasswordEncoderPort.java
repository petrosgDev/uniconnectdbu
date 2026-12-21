package et.edu.dbu.eventhub.application.port.out;

/**
 * Outbound port for deterministic password hashing and verification.
 */
public interface PasswordEncoderPort {
    String encode(String rawPassword);

    default boolean matches(String rawPassword, String encodedPassword) {
        return rawPassword != null && encodedPassword != null && encodedPassword.equals(encode(rawPassword));
    }
}
