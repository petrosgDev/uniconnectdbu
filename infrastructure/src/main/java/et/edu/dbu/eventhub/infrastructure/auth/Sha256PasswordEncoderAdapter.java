package et.edu.dbu.eventhub.infrastructure.auth;

import et.edu.dbu.eventhub.application.port.out.PasswordEncoderPort;
import org.springframework.stereotype.Component;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Base64;

/**
 * SHA-256 salted password encoder matching legacy UniConnect local credential hashes.
 */
@Component
public class Sha256PasswordEncoderAdapter implements PasswordEncoderPort {

    private static final String SALT_PREFIX = "eventhub-dbu:";

    @Override
    public String encode(String rawPassword) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] encoded = digest.digest((SALT_PREFIX + rawPassword).getBytes(StandardCharsets.UTF_8));
            return Base64.getEncoder().encodeToString(encoded);
        } catch (Exception e) {
            throw new IllegalStateException("SHA-256 unavailable", e);
        }
    }
}
