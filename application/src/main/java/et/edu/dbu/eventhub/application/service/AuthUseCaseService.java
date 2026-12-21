package et.edu.dbu.eventhub.application.service;

import et.edu.dbu.eventhub.application.port.out.IdentityAuthPort;
import et.edu.dbu.eventhub.application.port.out.PasswordEncoderPort;
import et.edu.dbu.eventhub.application.support.ValidationSupport;
import et.edu.dbu.eventhub.domain.exception.ConflictException;
import et.edu.dbu.eventhub.domain.exception.UnauthorizedException;
import et.edu.dbu.eventhub.domain.model.UserAccount;
import et.edu.dbu.eventhub.domain.repository.UserAccountRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Application use cases for local account authentication, role governance,
 * session management, and delegated Clerk identity synchronization.
 */
@Service
public class AuthUseCaseService {

    private final UserAccountRepository userRepository;
    private final IdentityAuthPort identityAuthPort;
    private final PasswordEncoderPort passwordEncoder;
    private final Map<String, LocalSession> localSessions = new ConcurrentHashMap<>();
    private final SecureRandom secureRandom = new SecureRandom();

    public AuthUseCaseService(
            UserAccountRepository userRepository,
            IdentityAuthPort identityAuthPort,
            PasswordEncoderPort passwordEncoder) {
        this.userRepository = userRepository;
        this.identityAuthPort = identityAuthPort;
        this.passwordEncoder = passwordEncoder;
    }

    public static String normalizeRole(String raw) {
        if (raw == null) return null;
        return switch (raw.trim().toLowerCase()) {
            case "admin", "administrator" -> "admin";
            case "vendor", "organizer" -> "organizer";
            case "user", "student" -> "student";
            default -> null;
        };
    }

    public static String groupForRole(String normalizedRole) {
        if ("admin".equals(normalizedRole)) return "admin";
        if ("organizer".equals(normalizedRole)) return "vendor";
        return "user";
    }

    public boolean isIdentityAuthConfigured() {
        return identityAuthPort.isConfigured();
    }

    public Map<String, Object> getAuthPublicConfig() {
        return identityAuthPort.getPublicConfig();
    }

    @Transactional
    public UserAccount verifyAndSyncClerkSession(String authorizationHeader, Map<String, String> overrides) {
        return identityAuthPort.verifyAndSyncSession(authorizationHeader, overrides);
    }

    public List<UserAccount> getAllUsers() {
        return userRepository.findAll();
    }

    public String issueLocalSession(UserAccount user) {
        byte[] tokenBytes = new byte[32];
        secureRandom.nextBytes(tokenBytes);
        String token = Base64.getUrlEncoder().withoutPadding().encodeToString(tokenBytes);
        localSessions.put(token, new LocalSession(user.getId(), Instant.now().plus(Duration.ofDays(30))));
        return token;
    }

    public void revokeLocalSession(String authorizationHeader) {
        try {
            localSessions.remove(extractBearerToken(authorizationHeader));
        } catch (UnauthorizedException ignored) {
            // External JWT sessions expire independently with their identity provider.
        }
    }

    @Transactional
    public UserAccount getAuthenticatedAccount(String authorizationHeader) {
        String token = extractBearerToken(authorizationHeader);
        LocalSession session = localSessions.get(token);
        if (session != null) {
            if (session.expiresAt().isBefore(Instant.now())) {
                localSessions.remove(token);
                throw new UnauthorizedException("Session expired. Sign in again to continue.");
            }
            return userRepository.findById(session.userId())
                    .orElseThrow(() -> new UnauthorizedException("Session account no longer exists."));
        }
        if (token.chars().filter(character -> character == '.').count() != 2) {
            throw new UnauthorizedException("Invalid or expired session.");
        }
        return identityAuthPort.verifyAndSyncSession(authorizationHeader, Map.of());
    }

    @Transactional
    public Optional<UserAccount> updateUserRole(String id, String role) {
        String normalized = normalizeRole(role);
        if (normalized == null) {
            return Optional.empty();
        }
        return userRepository.findById(id).map(u -> {
            u.setRole(normalized);
            u.setAccountGroup(groupForRole(normalized));
            return userRepository.save(u);
        });
    }

    @Transactional
    public Optional<UserAccount> authenticateLocal(String email, String rawPassword) {
        if (email == null || email.isBlank() || rawPassword == null || rawPassword.isBlank()) {
            return Optional.empty();
        }
        Optional<UserAccount> found = userRepository.findByEmailIgnoreCase(email.trim());
        if (found.isEmpty()) {
            return Optional.empty();
        }
        UserAccount user = found.get();
        if (!passwordEncoder.matches(rawPassword, user.getPasswordHash())) {
            return Optional.empty();
        }
        user.setLastLoginAt(Instant.now().toString());
        return Optional.of(userRepository.save(user));
    }

    @Transactional
    public UserAccount registerLocalUser(String name, String email, String password, String department, String requestedRole) {
        String cleanEmail = email.trim().toLowerCase();
        if (userRepository.findByEmailIgnoreCase(cleanEmail).isPresent()) {
            throw new ConflictException("An account with this email already exists.");
        }
        String normalizedRole = Optional.ofNullable(normalizeRole(requestedRole)).orElse("student");
        String now = Instant.now().toString();
        UserAccount account = new UserAccount();
        account.setId("usr-" + System.currentTimeMillis());
        account.setName(name.trim());
        account.setEmail(cleanEmail);
        account.setRole(normalizedRole);
        account.setAccountGroup(groupForRole(normalizedRole));
        account.setDepartment(ValidationSupport.firstNonBlank(department, "Computer Science"));
        account.setStudentIdNumber("DBU/" + (Math.abs(cleanEmail.hashCode()) % 9000 + 1000) + "/26");
        if ("organizer".equals(normalizedRole)) {
            account.setOrganizationName(name.trim());
            account.setVendorSubtype("club");
            account.setVerificationStatus("pending");
        }
        account.setAuthProvider("local");
        account.setPasswordHash(passwordEncoder.encode(password));
        account.setCreatedAt(now);
        account.setLastLoginAt(now);
        return userRepository.save(account);
    }

    public static String extractBearerToken(String header) {
        if (header == null || !header.startsWith("Bearer ")) {
            throw new UnauthorizedException("Missing Authorization: Bearer token.");
        }
        String token = header.substring("Bearer ".length()).trim();
        if (token.isBlank()) {
            throw new UnauthorizedException("Empty Bearer token.");
        }
        return token;
    }

    private record LocalSession(String userId, Instant expiresAt) {}
}
