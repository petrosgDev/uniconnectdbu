package et.edu.dbu.eventhub.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import et.edu.dbu.eventhub.model.UserAccount;
import et.edu.dbu.eventhub.repository.UserAccountRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.io.IOException;
import java.math.BigInteger;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.security.KeyFactory;
import java.security.MessageDigest;
import java.security.PublicKey;
import java.security.SecureRandom;
import java.security.Signature;
import java.security.spec.RSAPublicKeySpec;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Verifies Clerk session JWTs against Clerk's JWKS endpoint, fetches verified user
 * profiles from Clerk Backend API, and persists UserAccount records in Neon PostgreSQL.
 */
@Service
public class ClerkAuthService {

    private static final Set<String> VALID_ROLES = Set.of("student", "organizer", "admin");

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

    public static String hashPassword(String rawPassword) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] encoded = digest.digest(("eventhub-dbu:" + rawPassword).getBytes(StandardCharsets.UTF_8));
            return Base64.getEncoder().encodeToString(encoded);
        } catch (Exception e) {
            throw new IllegalStateException("SHA-256 unavailable", e);
        }
    }

    private final ObjectMapper objectMapper;
    private final UserAccountRepository userRepository;
    private final HttpClient httpClient;
    private final String publishableKey;
    private final String secretKey;
    private final String frontendApi;
    private final Map<String, PublicKey> jwksCache = new ConcurrentHashMap<>();
    private final Map<String, LocalSession> localSessions = new ConcurrentHashMap<>();
    private final SecureRandom secureRandom = new SecureRandom();

    public ClerkAuthService(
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

    public boolean isConfigured() {
        return !publishableKey.isBlank() && !frontendApi.isBlank();
    }

    public Map<String, Object> getPublicConfig() {
        return Map.of(
                "clerkEnabled", isConfigured(),
                "publishableKey", publishableKey,
                "frontendApi", frontendApi
        );
    }

    @Transactional
    public UserAccount verifyAndSyncSession(String authorizationHeader, Map<String, String> overrides)
            throws Exception {
        if (!isConfigured()) {
            throw new IllegalStateException("Clerk is not configured on the server.");
        }
        String token = extractBearerToken(authorizationHeader);
        JsonNode claims = verifyJwt(token);

        String clerkUserId = claims.path("sub").asText("");
        if (clerkUserId.isBlank()) {
            throw new SecurityException("Clerk token is missing subject (sub).");
        }

        ClerkUserProfile profile = fetchClerkProfile(clerkUserId, claims);

        String requestedRole = overrides != null ? overrides.get("role") : null;
        String requestedDept = overrides != null ? overrides.get("department") : null;
        String requestedName = overrides != null ? overrides.get("name") : null;
        String requestedEmail = overrides != null ? overrides.get("email") : null;

        String now = Instant.now().toString();
        UserAccount account = userRepository.findById(clerkUserId).orElseGet(() -> {
            UserAccount created = new UserAccount();
            created.setId(clerkUserId);
            created.setCreatedAt(now);
            created.setStudentIdNumber("DBU/CLK/" + Math.abs(clerkUserId.hashCode() % 9000 + 1000));
            return created;
        });

        String resolvedName = firstNonBlank(profile.name, requestedName, account.getName(), "DBU Member");
        String resolvedEmail = firstNonBlank(profile.email, requestedEmail, account.getEmail(), clerkUserId + "@dbu.edu.et");
        String reqNorm = normalizeRole(requestedRole);
        String profNorm = normalizeRole(profile.role);
        String resolvedRole = reqNorm != null
                ? reqNorm
                : (profNorm != null ? profNorm : firstNonBlank(account.getRole(), "student"));
        String resolvedDept = firstNonBlank(requestedDept, account.getDepartment(), "Computer Science");

        account.setName(resolvedName);
        account.setEmail(resolvedEmail);
        account.setRole(resolvedRole);
        account.setAccountGroup(groupForRole(resolvedRole));
        account.setDepartment(resolvedDept);
        account.setAvatarUrl(profile.avatarUrl);
        account.setAuthProvider("clerk");
        account.setLastLoginAt(now);

        return userRepository.save(account);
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
        } catch (SecurityException ignored) {
            // Clerk sessions are verified by their token issuer and expire independently.
        }
    }

    @Transactional
    public UserAccount getAuthenticatedAccount(String authorizationHeader) throws Exception {
        String token = extractBearerToken(authorizationHeader);
        LocalSession session = localSessions.get(token);
        if (session != null) {
            if (session.expiresAt.isBefore(Instant.now())) {
                localSessions.remove(token);
                throw new SecurityException("Session expired. Sign in again to continue.");
            }
            return userRepository.findById(session.userId)
                    .orElseThrow(() -> new SecurityException("Session account no longer exists."));
        }
        if (token.chars().filter(character -> character == '.').count() != 2) {
            throw new SecurityException("Invalid or expired session.");
        }
        return verifyAndSyncSession(authorizationHeader, Map.of());
    }

    @Transactional
    public UserAccount saveOnboardingProfile(String authorizationHeader, Map<String, Object> input) throws Exception {
        UserAccount user = getAuthenticatedAccount(authorizationHeader);
        if (!"student".equals(user.getRole()) && !"organizer".equals(user.getRole())) {
            throw new SecurityException("Administrator accounts do not use member onboarding.");
        }

        if ("student".equals(user.getRole())) {
            setString(input, "name", 120, user::setName);
            setString(input, "username", 30, user::setUsername);
            setString(input, "bio", 280, user::setBio);
            setString(input, "phone", 40, user::setPhone);
            setString(input, "gender", 40, user::setGender);
            setString(input, "college", 200, user::setCollege);
            setString(input, "department", 200, user::setDepartment);
            setString(input, "campus", 120, user::setCampus);
            setString(input, "yearLevel", 80, user::setYearLevel);
            setString(input, "studentIdNumber", 64, user::setStudentIdNumber);
            setString(input, "avatarUrl", 3_000_000, user::setAvatarUrl);
            if (input.containsKey("username")) {
                String username = user.getUsername();
                if (username == null || !username.matches("^[a-zA-Z0-9._]{3,30}$")) {
                    throw new IllegalArgumentException("Username must be 3–30 characters using letters, numbers, periods, or underscores.");
                }
                boolean duplicate = userRepository.findByUsernameIgnoreCase(username)
                        .filter(existing -> !existing.getId().equals(user.getId()))
                        .isPresent();
                if (duplicate) throw new IllegalArgumentException("That username is already in use.");
            }
            setStringList(input, "interests", 50, user::setInterests);
            setStringList(input, "eventPreferences", 50, user::setEventPreferences);
            setStringList(input, "followedOrganizations", 50, user::setFollowedOrganizations);
            setStringList(input, "postPreferences", 50, user::setPostPreferences);
        } else {
            setString(input, "organizationName", 160, user::setOrganizationName);
            setString(input, "organizationLogoUrl", 3_000_000, user::setOrganizationLogoUrl);
            setString(input, "organizationDescription", 500, user::setOrganizationDescription);
            setString(input, "organizationCategory", 100, user::setOrganizationCategory);
            setString(input, "contactPhone", 40, user::setContactPhone);
            setString(input, "contactEmail", 254, user::setContactEmail);
            setString(input, "vendorSubtype", 40, user::setVendorSubtype);
            setStringList(input, "vendorServices", 50, user::setVendorServices);
        }
        setStringList(input, "notificationPreferences", 50, user::setNotificationPreferences);

        if (input.containsKey("onboardingStep")) {
            int step = readInteger(input.get("onboardingStep"), "onboardingStep");
            int maxSteps = "organizer".equals(user.getRole()) ? 5 : 9;
            if (step < 0 || step > maxSteps) throw new IllegalArgumentException("onboardingStep is outside the available steps.");
            user.setOnboardingStep(step);
        }
        if (input.containsKey("onboardingCompleted")) {
            Object value = input.get("onboardingCompleted");
            if (!(value instanceof Boolean completed)) {
                throw new IllegalArgumentException("onboardingCompleted must be a boolean.");
            }
            user.setOnboardingCompleted(completed);
        }

        List<Object> completionFields = "student".equals(user.getRole())
                ? Arrays.asList(
                        user.getName(), user.getUsername(), user.getAvatarUrl(), user.getBio(), user.getPhone(),
                        user.getGender(), user.getCollege(), user.getDepartment(), user.getYearLevel(),
                        user.getCampus(), user.getStudentIdNumber(), user.getInterests().size(),
                        user.getEventPreferences().size(), user.getFollowedOrganizations().size(), user.getPostPreferences().size())
                : Arrays.asList(
                        user.getOrganizationName(), user.getOrganizationLogoUrl(), user.getOrganizationDescription(),
                        user.getOrganizationCategory(), user.getContactEmail() == null ? user.getEmail() : user.getContactEmail(),
                        user.getContactPhone() == null ? user.getPhone() : user.getContactPhone());
        long complete = completionFields.stream()
                .filter(value -> value != null && !value.toString().isBlank() && !"0".equals(value.toString()))
                .count();
        user.setProfileCompletion((int) Math.round(100.0 * complete / completionFields.size()));
        return userRepository.save(user);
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
        if (user.getPasswordHash() == null || !user.getPasswordHash().equals(hashPassword(rawPassword))) {
            return Optional.empty();
        }
        user.setLastLoginAt(Instant.now().toString());
        return Optional.of(userRepository.save(user));
    }

    @Transactional
    public UserAccount registerLocalUser(String name, String email, String password, String department, String requestedRole) {
        String cleanEmail = email.trim().toLowerCase();
        if (userRepository.findByEmailIgnoreCase(cleanEmail).isPresent()) {
            throw new IllegalArgumentException("An account with this email already exists.");
        }
        String normalizedRole = Optional.ofNullable(normalizeRole(requestedRole)).orElse("student");
        String now = Instant.now().toString();
        UserAccount account = new UserAccount();
        account.setId("usr-" + System.currentTimeMillis());
        account.setName(name.trim());
        account.setEmail(cleanEmail);
        account.setRole(normalizedRole);
        account.setAccountGroup(groupForRole(normalizedRole));
        account.setDepartment(firstNonBlank(department, "Computer Science"));
        account.setStudentIdNumber("DBU/" + (Math.abs(cleanEmail.hashCode()) % 9000 + 1000) + "/26");
        if ("organizer".equals(normalizedRole)) {
            account.setOrganizationName(name.trim());
            account.setVendorSubtype("club");
            account.setVerificationStatus("pending");
        }
        account.setAuthProvider("local");
        account.setPasswordHash(hashPassword(password));
        account.setCreatedAt(now);
        account.setLastLoginAt(now);
        return userRepository.save(account);
    }

    private void setString(Map<String, Object> input, String key, int maxLength, java.util.function.Consumer<String> setter) {
        if (!input.containsKey(key)) return;
        Object value = input.get(key);
        if (!(value instanceof String text) || text.length() > maxLength) {
            throw new IllegalArgumentException(key + " must be a string of " + maxLength + " characters or fewer.");
        }
        setter.accept(text.trim());
    }

    private void setStringList(
            Map<String, Object> input,
            String key,
            int maxItems,
            java.util.function.Consumer<List<String>> setter) {
        if (!input.containsKey(key)) return;
        Object value = input.get(key);
        if (!(value instanceof List<?> values) || values.size() > maxItems) {
            throw new IllegalArgumentException(key + " must be a list of up to " + maxItems + " items.");
        }
        if (values.stream().anyMatch(item -> !(item instanceof String))) {
            throw new IllegalArgumentException(key + " may only contain text values.");
        }
        List<String> items = new ArrayList<>(values.stream()
                .map(String.class::cast)
                .map(String::trim)
                .filter(item -> !item.isEmpty())
                .map(item -> item.substring(0, Math.min(item.length(), 100)))
                .distinct()
                .toList());
        setter.accept(items);
    }

    private int readInteger(Object value, String fieldName) {
        if (!(value instanceof Number number) || number.doubleValue() % 1 != 0) {
            throw new IllegalArgumentException(fieldName + " must be an integer.");
        }
        return number.intValue();
    }

    public JsonNode verifyJwt(String token) throws Exception {
        String[] parts = token.split("\\.");
        if (parts.length != 3) {
            throw new SecurityException("Malformed Clerk JWT.");
        }

        JsonNode header;
        try {
            header = objectMapper.readTree(base64UrlDecode(parts[0]));
        } catch (IllegalArgumentException | IOException e) {
            throw new SecurityException("Malformed Clerk JWT header.");
        }
        String alg = header.path("alg").asText("");
        String kid = header.path("kid").asText("");
        if (!"RS256".equals(alg) || kid.isBlank()) {
            throw new SecurityException("Unsupported Clerk JWT algorithm or missing key ID.");
        }

        PublicKey key = getPublicKey(kid);
        byte[] signingInput = (parts[0] + "." + parts[1]).getBytes(StandardCharsets.UTF_8);
        byte[] signatureBytes;
        try {
            signatureBytes = base64UrlDecode(parts[2]);
        } catch (IllegalArgumentException e) {
            throw new SecurityException("Malformed Clerk JWT signature encoding.");
        }

        Signature verifier = Signature.getInstance("SHA256withRSA");
        verifier.initVerify(key);
        verifier.update(signingInput);
        if (!verifier.verify(signatureBytes)) {
            throw new SecurityException("Invalid Clerk JWT signature.");
        }

        JsonNode payload = objectMapper.readTree(base64UrlDecode(parts[1]));
        long nowSeconds = Instant.now().getEpochSecond();
        long exp = payload.path("exp").asLong(0);
        long nbf = payload.path("nbf").asLong(0);
        if (exp <= 0 || nowSeconds > exp + 30) {
            throw new SecurityException("Clerk session token has expired.");
        }
        if (nbf > 0 && nowSeconds + 30 < nbf) {
            throw new SecurityException("Clerk session token is not active yet.");
        }

        String iss = payload.path("iss").asText("");
        String expectedIss = "https://" + frontendApi;
        if (!iss.isBlank() && !iss.equals(expectedIss)) {
            throw new SecurityException("Unexpected Clerk token issuer.");
        }

        return payload;
    }

    private PublicKey getPublicKey(String kid) throws Exception {
        PublicKey cached = jwksCache.get(kid);
        if (cached != null) {
            return cached;
        }
        refreshJwks();
        PublicKey refreshed = jwksCache.get(kid);
        if (refreshed == null) {
            throw new SecurityException("Clerk JWKS key not found for kid: " + kid);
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

    private String extractBearerToken(String header) {
        if (header == null || !header.startsWith("Bearer ")) {
            throw new SecurityException("Missing Authorization: Bearer token.");
        }
        String token = header.substring("Bearer ".length()).trim();
        if (token.isBlank()) {
            throw new SecurityException("Empty Bearer token.");
        }
        return token;
    }

    private byte[] base64UrlDecode(String input) {
        return Base64.getUrlDecoder().decode(input);
    }

    private String firstNonBlank(String... values) {
        for (String v : values) {
            if (v != null && !v.isBlank()) return v.trim();
        }
        return null;
    }

    private record ClerkUserProfile(String name, String email, String avatarUrl, String role) {}
    private record LocalSession(String userId, Instant expiresAt) {}
}
