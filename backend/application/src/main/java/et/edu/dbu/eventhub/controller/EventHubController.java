package et.edu.dbu.eventhub.controller;

import et.edu.dbu.eventhub.model.*;
import et.edu.dbu.eventhub.service.CertificatePdfService;
import et.edu.dbu.eventhub.service.ClerkAuthService;
import et.edu.dbu.eventhub.service.EventHubService;
import et.edu.dbu.eventhub.service.UploadThingService;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api")
public class EventHubController {

    private static final Logger LOGGER = LoggerFactory.getLogger(EventHubController.class);

    private final EventHubService service;
    private final UploadThingService uploadThingService;
    private final ClerkAuthService clerkAuthService;
    private final CertificatePdfService certificatePdfService;

    public EventHubController(
            EventHubService service,
            UploadThingService uploadThingService,
            ClerkAuthService clerkAuthService,
            CertificatePdfService certificatePdfService) {
        this.service = service;
        this.uploadThingService = uploadThingService;
        this.clerkAuthService = clerkAuthService;
        this.certificatePdfService = certificatePdfService;
    }

    /* ==================== HEALTH & UPLOADS ==================== */
    @GetMapping("/health")
    public Map<String, Object> health() {
        return Map.of(
                "ok", true,
                "service", "eventhub-dbu",
                "uploadThingConfigured", uploadThingService.isConfigured(),
                "clerkConfigured", clerkAuthService.isConfigured()
        );
    }

    @PostMapping(value = "/uploads/image", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<Map<String, Object>> uploadImage(@RequestParam("file") MultipartFile file) {
        try {
            return ResponseEntity.ok(uploadThingService.uploadImage(file));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("ok", false, "message", e.getMessage()));
        } catch (IllegalStateException e) {
            return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE).body(Map.of("ok", false, "message", e.getMessage()));
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.BAD_GATEWAY).body(Map.of("ok", false, "message", "Image upload failed: " + e.getMessage()));
        }
    }

    @PostMapping(value = "/uploads/file", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<Map<String, Object>> uploadFile(@RequestParam("file") MultipartFile file) {
        try {
            return ResponseEntity.ok(uploadThingService.uploadFile(file));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("ok", false, "message", e.getMessage()));
        } catch (IllegalStateException e) {
            return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE).body(Map.of("ok", false, "message", e.getMessage()));
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.BAD_GATEWAY).body(Map.of("ok", false, "message", "File upload failed: " + e.getMessage()));
        }
    }

    /* ==================== EVENTS ==================== */
    @GetMapping("/events")
    public List<CampusEvent> listEvents() {
        return service.getAllEvents();
    }

    @GetMapping("/events/{id}")
    public ResponseEntity<CampusEvent> getEvent(@PathVariable String id) {
        return service.getEventById(id)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @PostMapping("/events")
    public ResponseEntity<?> createEvent(@RequestBody CampusEvent payload) {
        try {
            return ResponseEntity.status(HttpStatus.CREATED).body(service.createEvent(payload));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("ok", false, "message", e.getMessage()));
        }
    }

    @PutMapping("/events/{id}")
    public ResponseEntity<?> updateEvent(@PathVariable String id, @RequestBody CampusEvent payload) {
        if (payload != null && payload.getCapacity() > 0 && (payload.getCapacity() < 5 || payload.getCapacity() > 5000)) {
            return ResponseEntity.badRequest().body(Map.of("ok", false, "message", "Capacity must be between 5 and 5,000."));
        }
        if (payload != null && payload.getPriceEtb() < 0) {
            return ResponseEntity.badRequest().body(Map.of("ok", false, "message", "Ticket price cannot be negative."));
        }
        return service.updateEvent(id, payload)
                .<ResponseEntity<?>>map(ResponseEntity::ok)
                .orElseGet(() -> ResponseEntity.notFound().build());
    }

    @PatchMapping("/events/{id}/status")
    public ResponseEntity<CampusEvent> updateEventStatus(
            @PathVariable String id,
            @RequestBody Map<String, String> body) {
        String status = body.getOrDefault("status", "approved");
        String reviewNote = body.get("reviewNote");
        return service.updateEventStatus(id, status, reviewNote)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    /* ==================== TICKETS & QR CHECK-IN ==================== */
    @GetMapping("/tickets")
    public List<Ticket> listTickets() {
        return service.getAllTickets();
    }

    @PostMapping("/tickets/register")
    public ResponseEntity<Map<String, Object>> registerTicket(@RequestBody Map<String, String> req) {
        return ResponseEntity.ok(service.registerForEvent(req));
    }

    @PostMapping("/tickets/scan")
    public ResponseEntity<Map<String, Object>> scanTicket(@RequestBody Map<String, String> req) {
        return ResponseEntity.ok(service.scanTicket(req.get("ticketId")));
    }

    @DeleteMapping("/tickets/{id}")
    public ResponseEntity<Void> cancelTicket(@PathVariable String id) {
        boolean cancelled = service.cancelTicket(id);
        return cancelled ? ResponseEntity.noContent().build() : ResponseEntity.notFound().build();
    }

    /* ==================== CERTIFICATES ==================== */
    @GetMapping("/certificates")
    public List<Certificate> listCertificates() {
        return service.getAllCertificates();
    }

    @GetMapping("/events/{eventId}/eligible-participants")
    public ResponseEntity<Map<String, Object>> listEligibleParticipants(@PathVariable String eventId) {
        Map<String, Object> summary = service.getEligibleParticipants(eventId);
        if (!Boolean.TRUE.equals(summary.get("ok"))) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(summary);
        }
        return ResponseEntity.ok(summary);
    }

    @PostMapping("/certificates/generate")
    public ResponseEntity<Map<String, Object>> generateCertificates(@RequestBody Map<String, Object> payload) {
        Map<String, Object> result = service.generateCertificatesBatch(payload);
        if (!Boolean.TRUE.equals(result.get("ok"))) {
            return ResponseEntity.badRequest().body(result);
        }
        return ResponseEntity.status(HttpStatus.CREATED).body(result);
    }

    @GetMapping("/certificates/verify/{code}")
    public ResponseEntity<Map<String, Object>> verifyCertificate(@PathVariable String code) {
        return service.getCertificateByCode(code)
                .map(cert -> ResponseEntity.ok(Map.<String, Object>of(
                        "ok", true,
                        "valid", "verified".equalsIgnoreCase(cert.getVerificationStatus()),
                        "certificate", cert
                )))
                .orElseGet(() -> ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of(
                        "ok", false,
                        "valid", false,
                        "message", "Certificate code \"" + code + "\" not found."
                )));
    }

    @GetMapping(value = "/certificates/{code}/pdf", produces = MediaType.APPLICATION_PDF_VALUE)
    public ResponseEntity<byte[]> downloadCertificatePdf(@PathVariable String code) {
        var optCert = service.getCertificateByCode(code);
        if (optCert.isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        try {
            Certificate cert = optCert.get();
            byte[] pdfBytes = certificatePdfService.generatePdf(cert);
            String safeFileName = cert.getCertificateCode().replaceAll("[^a-zA-Z0-9._-]", "_") + ".pdf";
            return ResponseEntity.ok()
                    .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + safeFileName + "\"")
                    .contentType(MediaType.APPLICATION_PDF)
                    .body(pdfBytes);
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).build();
        }
    }

    /* ==================== ADMIN GOVERNANCE ==================== */
    @GetMapping("/admin/applications")
    public List<OrganizerApplication> listApplications() {
        return service.getAllApplications();
    }

    @PatchMapping("/admin/applications/{id}")
    public ResponseEntity<OrganizerApplication> reviewApplication(
            @PathVariable String id,
            @RequestBody Map<String, String> body) {
        String status = body.getOrDefault("status", "approved");
        return service.reviewApplication(id, status)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @GetMapping("/admin/logs")
    public List<GovernanceLog> listLogs() {
        return service.getAllLogs();
    }

    /* ==================== AUTHENTICATION & CLERK ==================== */
    @GetMapping("/auth/config")
    public Map<String, Object> authConfig() {
        return clerkAuthService.getPublicConfig();
    }

    @PostMapping("/auth/clerk/sync")
    public ResponseEntity<Map<String, Object>> syncClerkSession(
            @RequestHeader(value = "Authorization", required = false) String authorizationHeader,
            @RequestBody(required = false) Map<String, String> overrides) {
        try {
            UserAccount account = clerkAuthService.verifyAndSyncSession(authorizationHeader, overrides);
            return ResponseEntity.ok(Map.of(
                    "ok", true,
                    "verified", true,
                    "user", account
            ));
        } catch (SecurityException e) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of(
                    "ok", false,
                    "message", e.getMessage()
            ));
        } catch (IllegalStateException e) {
            return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE).body(Map.of(
                    "ok", false,
                    "message", e.getMessage()
            ));
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.BAD_GATEWAY).body(Map.of(
                    "ok", false,
                    "message", "Clerk verification failed: " + e.getMessage()
            ));
        }
    }

    @GetMapping("/auth/users")
    public List<UserAccount> listUsers() {
        return clerkAuthService.getAllUsers();
    }

    @PostMapping("/auth/logout")
    public Map<String, Object> logout(
            @RequestHeader(value = "Authorization", required = false) String authorizationHeader) {
        clerkAuthService.revokeLocalSession(authorizationHeader);
        return Map.of("ok", true);
    }

    @GetMapping("/onboarding")
    public ResponseEntity<Map<String, Object>> getOnboardingProfile(
            @RequestHeader(value = "Authorization", required = false) String authorizationHeader) {
        try {
            UserAccount user = clerkAuthService.getAuthenticatedAccount(authorizationHeader);
            if ("admin".equals(user.getRole())) {
                return ResponseEntity.status(HttpStatus.FORBIDDEN)
                        .body(Map.of("ok", false, "message", "Administrator accounts do not use member onboarding."));
            }
            return ResponseEntity.ok(Map.of("ok", true, "user", user));
        } catch (SecurityException e) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("ok", false, "message", e.getMessage()));
        } catch (IllegalStateException e) {
            return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                    .body(Map.of("ok", false, "message", e.getMessage()));
        } catch (Exception e) {
            LOGGER.error("Could not load onboarding profile.", e);
            return ResponseEntity.status(HttpStatus.BAD_GATEWAY)
                    .body(Map.of("ok", false, "message", "Could not load onboarding profile."));
        }
    }

    @PatchMapping("/onboarding")
    public ResponseEntity<Map<String, Object>> saveOnboardingProfile(
            @RequestHeader(value = "Authorization", required = false) String authorizationHeader,
            @RequestBody Map<String, Object> payload) {
        try {
            UserAccount user = clerkAuthService.saveOnboardingProfile(authorizationHeader, payload);
            return ResponseEntity.ok(Map.of("ok", true, "user", user));
        } catch (SecurityException e) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("ok", false, "message", e.getMessage()));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("ok", false, "message", e.getMessage()));
        } catch (IllegalStateException e) {
            return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                    .body(Map.of("ok", false, "message", e.getMessage()));
        } catch (Exception e) {
            LOGGER.error("Could not save onboarding progress.", e);
            return ResponseEntity.status(HttpStatus.BAD_GATEWAY)
                    .body(Map.of("ok", false, "message", "Could not save onboarding progress."));
        }
    }

    @PatchMapping("/auth/users/{id}/role")
    public ResponseEntity<UserAccount> updateUserRole(
            @PathVariable String id,
            @RequestBody Map<String, String> body) {
        String role = body.getOrDefault("role", "student");
        return clerkAuthService.updateUserRole(id, role)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.badRequest().build());
    }

    @PostMapping("/auth/login")
    public ResponseEntity<Map<String, Object>> login(@RequestBody Map<String, String> credentials) {
        String email = credentials.getOrDefault("email", "").trim();
        String password = credentials.getOrDefault("password", "");
        if (!email.matches("^[^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}$") || password.isBlank()) {
            return ResponseEntity.badRequest().body(Map.of(
                    "ok", false,
                    "message", "A valid email and password are required."
            ));
        }
        return clerkAuthService.authenticateLocal(email, password)
                .<ResponseEntity<Map<String, Object>>>map(user -> ResponseEntity.ok(Map.of(
                        "ok", true,
                        "user", user,
                        "sessionToken", clerkAuthService.issueLocalSession(user)
                )))
                .orElseGet(() -> ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of(
                        "ok", false,
                        "message", "Invalid email or password."
                )));
    }

    @PostMapping("/auth/register")
    public ResponseEntity<Map<String, Object>> register(@RequestBody Map<String, String> payload) {
        String name = payload.getOrDefault("name", "").trim();
        String email = payload.getOrDefault("email", "").trim();
        String password = payload.getOrDefault("password", "");
        String department = payload.getOrDefault("department", "Computer Science");
        String role = payload.getOrDefault("role", "student");
        if (name.length() < 2 || !email.matches("^[^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}$") || password.length() < 4) {
            return ResponseEntity.badRequest().body(Map.of(
                    "ok", false,
                    "message", "Provide a valid name, email address, and minimum 4-character password."
            ));
        }
        try {
            UserAccount created = clerkAuthService.registerLocalUser(name, email, password, department, role);
            return ResponseEntity.status(HttpStatus.CREATED).body(Map.of(
                    "ok", true,
                    "user", created,
                    "sessionToken", clerkAuthService.issueLocalSession(created)
            ));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(HttpStatus.CONFLICT).body(Map.of(
                    "ok", false,
                    "message", e.getMessage()
            ));
        }
    }
}
