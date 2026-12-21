package et.edu.dbu.eventhub.application.port.out;

import et.edu.dbu.eventhub.domain.model.UserAccount;

import java.util.Map;

/**
 * Outbound port for external identity provider (Clerk) verification and profile sync.
 */
public interface IdentityAuthPort {
    boolean isConfigured();
    Map<String, Object> getPublicConfig();
    UserAccount verifyAndSyncSession(String authorizationHeader, Map<String, String> overrides);
}
