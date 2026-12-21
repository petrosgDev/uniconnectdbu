package et.edu.dbu.eventhub.infrastructure;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import et.edu.dbu.eventhub.application.IdentityAuthPort;
import et.edu.dbu.eventhub.application.AuthService;
import et.edu.dbu.eventhub.application.ValidationSupport;
import et.edu.dbu.eventhub.domain.ExternalGatewayException;
import et.edu.dbu.eventhub.domain.ServiceUnavailableException;
import et.edu.dbu.eventhub.domain.UnauthorizedException;
import et.edu.dbu.eventhub.domain.UserAccount;
import et.edu.dbu.eventhub.domain.UserAccountRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.io.IOException;
import java.math.BigInteger;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.security.KeyFactory;
import java.security.PublicKey;
import java.security.Signature;
import java.security.spec.RSAPublicKeySpec;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Verifies Clerk session JWTs against Clerk's JWKS endpoint, fetches verified user
 * profiles from Clerk Backend API, and persists UserAccount records.
 */
@Component
public class ClerkAuthAdapter implements IdentityAuthPort {

    private final ObjectMapper objectMapper;
    private final UserAccountRepository userRepository;
    private final HttpClient httpClient;
    private final String publishableKey;
    private final String secretKey;
    private final String frontendApi;
    private final Map<String, PublicKey> jwksCache = new ConcurrentHashMap<>();

    public ClerkAuthAdapter(
            ObjectMapper objectMapper,
            UserAccountRepository userRepository,
            @Value("${clerk.publishable-key:}") String publishableKey,
            @Value("${clerk.secret-key:}") String secretKey) {
        this.objectMapper = objectMapper;
        this.userRepository = userRepository;
        this.publishableKey = publishableKey == null ? "" : publishableKey.trim();
        this.secretKey = secretKey == null ? "" : secretKey.trim();
        this.frontendApi = deriveFrontendApi(this.publishableKey);
        this.httpClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(10))
                .build();
    }

    @Override
    public boolean isConfigured() {
        return !publishableKey.isBlank() && !frontendApi.isBlank();
    }

    @Override
    public Map<String, Object> getPublicConfig() {
        return Map.of(
                "clerkEnabled", isConfigured(),
                "publishableKey", publishableKey,
                "frontendApi", frontendApi
        );
    }

    @Override
    @Transactional
    public UserAccount verifyAndSyncSession(String authorizationHeader, Map<String, String> overrides) {
        if (!isConfigured()) {
            throw new ServiceUnavailableException("Clerk is not configured on the server.");
        }
        String token = AuthService.extractBearerToken(authorizationHeader);
        JsonNode claims = verifyJwt(token);

        String clerkUserId = claims.path("sub").asText("");
        if (clerkUserId.isBlank()) {
            throw new UnauthorizedException("Clerk token is missing subject (sub).");
        }

        ClerkUserProfile profile = fetchClerkProfile(clerkUserId, claims);

        String requestedRole = overrides != null ? overrides.get("role") : null;
        String requestedDept = overrides != null ? overrides.get("department") : null;
        String requestedName = overrides != null ? overrides.get("name") : null;
        String requestedEmail = overrides != null ? overrides.get("email") : null;

        String now = Instant.now().toString();
        UserAccount existingAccount = userRepository.findById(clerkUserId).orElse(null);
        boolean isNewClerkRecord = existingAccount == null;
        UserAccount account = existingAccount != null ? existingAccount : new UserAccount();
        if (isNewClerkRecord) {
            account.setId(clerkUserId);
            account.setCreatedAt(now);
            account.setStudentIdNumber("DBU/CLK/" + Math.abs(clerkUserId.hashCode() % 9000 + 1000));
        }

        String resolvedName = ValidationSupport.firstNonBlank(profile.name(), requestedName, account.getName(), "DBU Member");
        String resolvedEmail = ValidationSupport.firstNonBlank(profile.email(), requestedEmail, account.getEmail(), clerkUserId + "@dbu.edu.et");
        UserAccount emailTemplate = isNewClerkRecord && resolvedEmail != null
                ? userRepository.findByEmailIgnoreCase(resolvedEmail).orElse(null)
                : null;
        if (emailTemplate != null) {
            account.setDepartment(ValidationSupport.firstNonBlank(emailTemplate.getDepartment(), account.getDepartment()));
            account.setOrganizationName(emailTemplate.getOrganizationName());
            account.setVendorSubtype(emailTemplate.getVendorSubtype());
            account.setVerificationStatus(emailTemplate.getVerificationStatus());
            account.setYearLevel(emailTemplate.getYearLevel());
        }
        String reqNorm = AuthService.normalizeRole(requestedRole);
        String profNorm = AuthService.normalizeRole(profile.role());
        String templateRole = emailTemplate != null ? AuthService.normalizeRole(emailTemplate.getRole()) : null;
        String resolvedRole = reqNorm != null
                ? reqNorm
                : (profNorm != null
                        ? profNorm
                        : (!isNewClerkRecord
                                ? ValidationSupport.firstNonBlank(account.getRole(), "student")
                                : ValidationSupport.firstNonBlank(templateRole, "student")));
        String resolvedDept = ValidationSupport.firstNonBlank(requestedDept, account.getDepartment(), "Computer Science");

        account.setName(resolvedName);
        account.setEmail(resolvedEmail);
        account.setRole(resolvedRole);
        account.setAccountGroup(AuthService.groupForRole(resolvedRole));
        account.setDepartment(resolvedDept);
        account.setAvatarUrl(profile.avatarUrl());
        account.setAuthProvider("clerk");
        account.setLastLoginAt(now);

        return userRepository.save(account);
    }

    private JsonNode verifyJwt(String token) {
        String[] parts = token.split("\\.");
        if (parts.length != 3) {
            throw new UnauthorizedException("Malformed Clerk JWT.");
        }

        JsonNode header;
        try {
            header = objectMapper.readTree(base64UrlDecode(parts[0]));
        } catch (IllegalArgumentException | IOException e) {
            throw new UnauthorizedException("Malformed Clerk JWT header.");
        }
        String alg = header.path("alg").asText("");
        String kid = header.path("kid").asText("");
        if (!"RS256".equals(alg) || kid.isBlank()) {
            throw new UnauthorizedException("Unsupported Clerk JWT algorithm or missing key ID.");
        }

        try {
            PublicKey key = getPublicKey(kid);
            byte[] signingInput = (parts[0] + "." + parts[1]).getBytes(StandardCharsets.UTF_8);
            byte[] signatureBytes;
            try {
                signatureBytes = base64UrlDecode(parts[2]);
            } catch (IllegalArgumentException e) {
                throw new UnauthorizedException("Malformed Clerk JWT signature encoding.");
            }

            Signature verifier = Signature.getInstance("SHA256withRSA");
            verifier.initVerify(key);
            verifier.update(signingInput);
            if (!verifier.verify(signatureBytes)) {
                throw new UnauthorizedException("Invalid Clerk JWT signature.");
            }

            JsonNode payload = objectMapper.readTree(base64UrlDecode(parts[1]));
            long nowSeconds = Instant.now().getEpochSecond();
            long exp = payload.path("exp").asLong(0);
            long nbf = payload.path("nbf").asLong(0);
            if (exp <= 0 || nowSeconds > exp + 30) {
                throw new UnauthorizedException("Clerk session token has expired.");
            }
            if (nbf > 0 && nowSeconds + 30 < nbf) {
                throw new UnauthorizedException("Clerk session token is not active yet.");
            }

            String iss = payload.path("iss").asText("");
            String expectedIss = "https://" + frontendApi;
            if (!iss.isBlank() && !iss.equals(expectedIss)) {
                throw new UnauthorizedException("Unexpected Clerk token issuer.");
            }

            return payload;
        } catch (UnauthorizedException e) {
            throw e;
        } catch (Exception e) {
            throw new ExternalGatewayException("Clerk verification failed: " + e.getMessage(), e);
        }
    }

    private PublicKey getPublicKey(String kid) throws Exception {
        PublicKey cached = jwksCache.get(kid);
        if (cached != null) {
            return cached;
        }
        refreshJwks();
        PublicKey refreshed = jwksCache.get(kid);
        if (refreshed == null) {
            throw new UnauthorizedException("Clerk JWKS key not found for kid: " + kid);
        }
        return refreshed;
    }

    private synchronized void refreshJwks() throws Exception {
        String jwksUrl = "https://" + frontendApi + "/.well-known/jwks.json";
        HttpRequest req = HttpRequest.newBuilder()
                .uri(URI.create(jwksUrl))
                .timeout(Duration.ofSeconds(10))
                .header("User-Agent", "EventHubDBU/1.0")
                .GET()
                .build();
        HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
        if (resp.statusCode() < 200 || resp.statusCode() >= 300) {
            throw new IOException("Failed to fetch Clerk JWKS (" + resp.statusCode() + ")");
        }
        JsonNode root = objectMapper.readTree(resp.body());
        JsonNode keys = root.path("keys");
        if (!keys.isArray()) return;

        KeyFactory kf = KeyFactory.getInstance("RSA");
        for (JsonNode k : keys) {
            if (!"RSA".equals(k.path("kty").asText())) continue;
            String kid = k.path("kid").asText("");
            String n = k.path("n").asText("");
            String e = k.path("e").asText("");
            if (kid.isBlank() || n.isBlank() || e.isBlank()) continue;
            BigInteger modulus = new BigInteger(1, base64UrlDecode(n));
            BigInteger exponent = new BigInteger(1, base64UrlDecode(e));
            PublicKey pub = kf.generatePublic(new RSAPublicKeySpec(modulus, exponent));
            jwksCache.put(kid, pub);
        }
    }

    private ClerkUserProfile fetchClerkProfile(String clerkUserId, JsonNode claims) {
        String fallbackEmail = claims.path("email").asText(null);
        String fallbackName = claims.path("name").asText(null);

        if (secretKey.isBlank()) {
            return new ClerkUserProfile(fallbackName, fallbackEmail, null, null);
        }

        try {
            HttpRequest req = HttpRequest.newBuilder()
                    .uri(URI.create("https://api.clerk.com/v1/users/" + clerkUserId))
                    .timeout(Duration.ofSeconds(10))
                    .header("Authorization", "Bearer " + secretKey)
                    .header("User-Agent", "EventHubDBU/1.0")
                    .GET()
                    .build();
            HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
            if (resp.statusCode() >= 200 && resp.statusCode() < 300) {
                JsonNode u = objectMapper.readTree(resp.body());
                String firstName = u.path("first_name").asText("");
                String lastName = u.path("last_name").asText("");
                String fullName = (firstName + " " + lastName).trim();
                if (fullName.isBlank()) {
                    fullName = u.path("username").asText("");
                }

                String primaryEmailId = u.path("primary_email_address_id").asText("");
                String email = "";
                JsonNode emails = u.path("email_addresses");
                if (emails.isArray()) {
                    for (JsonNode e : emails) {
                        String addr = e.path("email_address").asText("");
                        if (e.path("id").asText("").equals(primaryEmailId) || email.isBlank()) {
                            email = addr;
                        }
                    }
                }
                String avatarUrl = u.path("image_url").asText(null);
                String metaRole = u.path("public_metadata").path("role").asText(null);
                return new ClerkUserProfile(
                        fullName.isBlank() ? fallbackName : fullName,
                        email.isBlank() ? fallbackEmail : email,
                        avatarUrl,
                        metaRole
                );
            }
        } catch (Exception ignored) {
        }
        return new ClerkUserProfile(fallbackName, fallbackEmail, null, null);
    }

    private String deriveFrontendApi(String pk) {
        if (pk == null || !pk.startsWith("pk_")) return "";
        String[] parts = pk.split("_", 3);
        if (parts.length < 3) return "";
        try {
            String decoded = new String(Base64.getDecoder().decode(parts[2]), StandardCharsets.UTF_8);
            return decoded.endsWith("$") ? decoded.substring(0, decoded.length() - 1) : decoded;
        } catch (Exception e) {
            return "";
        }
    }

    private byte[] base64UrlDecode(String input) {
        return Base64.getUrlDecoder().decode(input);
    }

    private record ClerkUserProfile(String name, String email, String avatarUrl, String role) {}
}
