package et.edu.dbu.eventhub.infrastructure.database;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import et.edu.dbu.eventhub.application.FileStoragePort;
import et.edu.dbu.eventhub.application.PasswordEncoderPort;
import et.edu.dbu.eventhub.domain.*;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.io.Resource;
import org.springframework.core.io.support.PathMatchingResourcePatternResolver;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.io.InputStream;
import java.util.*;

/**
 * Seeds all media images, platform catalogs, mutable state collections,
 * sample events, tickets, certificates, organizer applications, governance logs,
 * and default accounts into the configured database (MySQL / PostgreSQL / H2).
 */
@Component
public class DatabaseSeeder implements CommandLineRunner {

    private static final Logger LOGGER = LoggerFactory.getLogger(DatabaseSeeder.class);

    private static final Map<String, String> STATE_KEY_MAPPING = Map.ofEntries(
            Map.entry("INITIAL_VENDOR_PROFILE", "vendorProfile"),
            Map.entry("INITIAL_VENDOR_FOLLOWERS", "vendorFollowerRecords"),
            Map.entry("INITIAL_VENDOR_POSTS", "vendorPosts"),
            Map.entry("INITIAL_POST_COMMENTS", "postComments"),
            Map.entry("INITIAL_VENUE_REQUESTS", "venueRequests"),
            Map.entry("INITIAL_VENDOR_ANNOUNCEMENTS", "vendorAnnouncements"),
            Map.entry("INITIAL_VENDOR_CERT_REQUESTS", "vendorCertRequests"),
            Map.entry("INITIAL_COMPLETION_REPORTS", "completionReports"),
            Map.entry("INITIAL_STUDENT_NOTIFICATIONS", "studentNotifications"),
            Map.entry("INITIAL_STUDENT_FEEDBACK", "studentFeedback"),
            Map.entry("INITIAL_ADMIN_VENUES", "adminVenues"),
            Map.entry("INITIAL_ADMIN_RESOURCES", "adminResources"),
            Map.entry("INITIAL_UNIVERSITY_ANNOUNCEMENTS", "universityAnnouncements"),
            Map.entry("INITIAL_COMPLAINTS", "complaints"),
            Map.entry("INITIAL_SYSTEM_SETTINGS", "systemSettings")
    );

    private final CampusEventRepository eventRepo;
    private final TicketRepository ticketRepo;
    private final CertificateRepository certRepo;
    private final OrganizerApplicationRepository appRepo;
    private final GovernanceLogRepository logRepo;
    private final UserAccountRepository userRepo;
    private final MediaAssetRepository mediaRepo;
    private final PlatformCatalogRepository catalogRepo;
    private final PasswordEncoderPort passwordEncoder;
    private final FileStoragePort fileStoragePort;
    private final ObjectMapper objectMapper;

    public DatabaseSeeder(
            CampusEventRepository eventRepo,
            TicketRepository ticketRepo,
            CertificateRepository certRepo,
            OrganizerApplicationRepository appRepo,
            GovernanceLogRepository logRepo,
            UserAccountRepository userRepo,
            MediaAssetRepository mediaRepo,
            PlatformCatalogRepository catalogRepo,
            PasswordEncoderPort passwordEncoder,
            FileStoragePort fileStoragePort,
            ObjectMapper objectMapper) {
        this.eventRepo = eventRepo;
        this.ticketRepo = ticketRepo;
        this.certRepo = certRepo;
        this.appRepo = appRepo;
        this.logRepo = logRepo;
        this.userRepo = userRepo;
        this.mediaRepo = mediaRepo;
        this.catalogRepo = catalogRepo;
        this.passwordEncoder = passwordEncoder;
        this.fileStoragePort = fileStoragePort;
        this.objectMapper = objectMapper;
    }

    @Override
    public void run(String... args) {
        try {
            seedMediaAssets();
            JsonNode catalogRoot = loadJsonResource("/seed-data/eventhub-catalog.json");
            JsonNode orgGroupsRoot = loadJsonResource("/seed-data/university-organizations.json");

            if (catalogRoot != null) {
                seedCatalogAndState(catalogRoot, orgGroupsRoot);
                seedEvents(catalogRoot.path("SAMPLE_EVENTS"));
                seedTickets(catalogRoot.path("INITIAL_SAMPLE_TICKETS"));
                seedCertificates(catalogRoot.path("INITIAL_SAMPLE_CERTIFICATES"));
                seedApplications(catalogRoot.path("INITIAL_ORGANIZER_APPLICATIONS"));
                seedLogs(catalogRoot.path("INITIAL_GOVERNANCE_LOGS"));
                seedDefaultUsers(catalogRoot.path("DEFAULT_USERS"));
            }
            LOGGER.info("Database seeding completed ({} media assets, {} catalog/state entries, {} events).",
                    mediaRepo.count(), catalogRepo.count(), eventRepo.count());
        } catch (Exception ex) {
            LOGGER.error("Database seed failed during startup: {}", ex.getMessage(), ex);
        }
    }

    private void seedMediaAssets() throws IOException {
        PathMatchingResourcePatternResolver resolver = new PathMatchingResourcePatternResolver();
        Resource[] resources = resolver.getResources("classpath*:seed-images/*");
        for (Resource res : resources) {
            String fileName = res.getFilename();
            if (fileName == null || fileName.isBlank()) {
                continue;
            }
            MediaAsset asset = mediaRepo.findByFileNameIgnoreCase(fileName).orElse(null);
            if (asset == null) {
                try (InputStream is = res.getInputStream()) {
                    byte[] bytes = is.readAllBytes();
                    asset = mediaRepo.save(new MediaAsset(fileName, fileName, contentTypeFor(fileName), bytes));
                } catch (Exception ex) {
                    LOGGER.warn("Failed to seed media asset {}: {}", fileName, ex.getMessage());
                    continue;
                }
            }
            if (fileStoragePort.isConfigured()
                    && (asset.getExternalUrl() == null || asset.getExternalUrl().isBlank())
                    && asset.getData() != null
                    && asset.getData().length > 0) {
                try {
                    Map<String, Object> uploaded = fileStoragePort.uploadImage(
                            asset.getFileName(),
                            asset.getContentType(),
                            asset.getData().length,
                            asset.getData()
                    );
                    Object url = uploaded.get("url");
                    if (url != null && !url.toString().isBlank()) {
                        asset.setExternalUrl(url.toString());
                        mediaRepo.save(asset);
                    }
                } catch (Exception ex) {
                    LOGGER.warn("UploadThing sync skipped for {}: {}", fileName, ex.getMessage());
                }
            }
        }
    }

    private void seedCatalogAndState(JsonNode catalogRoot, JsonNode orgGroupsRoot) throws IOException {
        Iterator<Map.Entry<String, JsonNode>> fields = catalogRoot.fields();
        while (fields.hasNext()) {
            Map.Entry<String, JsonNode> entry = fields.next();
            String key = entry.getKey();
            JsonNode val = entry.getValue();

            if (!catalogRepo.existsById(key)) {
                catalogRepo.save(new PlatformCatalog(key, "catalog", objectMapper.writeValueAsString(val)));
            }

            String stateKey = STATE_KEY_MAPPING.get(key);
            if (stateKey != null && !catalogRepo.existsById(stateKey)) {
                catalogRepo.save(new PlatformCatalog(stateKey, "state", objectMapper.writeValueAsString(val)));
            }
        }

        if (orgGroupsRoot != null && !catalogRepo.existsById("UNIVERSITY_ORGANIZATION_GROUPS")) {
            catalogRepo.save(new PlatformCatalog(
                    "UNIVERSITY_ORGANIZATION_GROUPS",
                    "catalog",
                    objectMapper.writeValueAsString(orgGroupsRoot)
            ));
        }

        if (!catalogRepo.existsById("vendorProfilesByKey")) {
            catalogRepo.save(new PlatformCatalog("vendorProfilesByKey", "state", "{}"));
        }
        if (!catalogRepo.existsById("vendorStatusByEmail")) {
            catalogRepo.save(new PlatformCatalog(
                    "vendorStatusByEmail",
                    "state",
                    "{\"fikir@dbu.edu.et\":\"verified\"}"
            ));
        }
        if (!catalogRepo.existsById("studentStatusByEmail")) {
            catalogRepo.save(new PlatformCatalog("studentStatusByEmail", "state", "{}"));
        }
    }

    private void seedEvents(JsonNode eventsNode) {
        if (!eventsNode.isArray()) return;
        for (JsonNode n : eventsNode) {
            String id = n.path("id").asText("");
            if (id.isBlank() || eventRepo.findById(id).isPresent()) continue;

            CampusEvent e = new CampusEvent();
            e.setId(id);
            e.setTitle(n.path("title").asText("Campus Event"));
            e.setCategory(n.path("category").asText("Academic Events"));
            e.setDescription(n.path("description").asText(""));
            e.setLongDescription(n.path("longDescription").asText(e.getDescription()));
            e.setDate(n.path("date").asText("2026-12-20"));
            e.setTime(n.path("time").asText("10:00 – 16:00"));
            e.setLocation(n.path("location").asText("Main Campus"));
            e.setVenueZone(n.path("venueZone").asText("Main Auditorium"));
            e.setCampus(n.path("campus").asText("Main Campus"));
            e.setOrganizer(n.path("organizer").asText("DBU"));
            e.setOrganizerEmail(n.path("organizerEmail").asText("events@dbu.edu.et"));
            e.setOrganizerDepartment(n.path("organizerDepartment").asText("Debre Birhan University"));
            e.setCapacity(n.path("capacity").asInt(100));
            e.setRegisteredCount(n.path("registeredCount").asInt(0));
            e.setAttendedCount(n.path("attendedCount").asInt(0));
            e.setPriceEtb(n.path("priceEtb").asInt(0));
            e.setImage(n.path("image").asText("/images/dbu-campus-portico.jpg"));
            e.setStatus(n.path("status").asText("approved"));
            e.setCreatedAt(n.path("createdAt").asText("2026-12-01"));
            e.setIsSampleData(n.path("isSampleData").asBoolean(true));
            e.setTargetAudience(n.path("targetAudience").asText("All DBU Students"));
            e.setRequiredResources(textOrNull(n.path("requiredResources")));
            e.setRegistrationDeadline(textOrNull(n.path("registrationDeadline")));
            e.setCertificateAvailable(n.path("certificateAvailable").asBoolean(true));
            e.setReviewNote(textOrNull(n.path("reviewNote")));
            e.setVendorSubtype(n.path("vendorSubtype").asText("club"));

            List<String> highlights = new ArrayList<>();
            if (n.path("highlights").isArray()) {
                for (JsonNode h : n.path("highlights")) {
                    highlights.add(h.asText());
                }
            }
            e.setHighlights(highlights);
            eventRepo.save(e);
        }
    }

    private void seedTickets(JsonNode ticketsNode) {
        if (ticketRepo.count() > 0 || !ticketsNode.isArray()) return;
        List<Ticket> list = new ArrayList<>();
        for (JsonNode n : ticketsNode) {
            Ticket t = new Ticket();
            t.setId(n.path("id").asText());
            t.setEventId(n.path("eventId").asText());
            t.setEventTitle(n.path("eventTitle").asText());
            t.setEventCategory(n.path("eventCategory").asText());
            t.setEventDate(n.path("eventDate").asText());
            t.setEventTime(n.path("eventTime").asText());
            t.setVenue(n.path("venue").asText());
            t.setStudentId(n.path("studentId").asText());
            t.setStudentName(n.path("studentName").asText());
            t.setStudentEmail(n.path("studentEmail").asText());
            t.setStudentDepartment(n.path("studentDepartment").asText());
            t.setIssuedAt(n.path("issuedAt").asText());
            t.setCheckedInAt(textOrNull(n.path("checkedInAt")));
            t.setStatus(n.path("status").asText("valid"));
            list.add(t);
        }
        ticketRepo.saveAll(list);
    }

    private void seedCertificates(JsonNode certsNode) {
        if (certRepo.count() > 0 || !certsNode.isArray()) return;
        List<Certificate> list = new ArrayList<>();
        for (JsonNode n : certsNode) {
            Certificate c = new Certificate();
            c.setId(n.path("id").asText());
            c.setCertificateCode(n.path("certificateCode").asText());
            c.setTitle(n.path("title").asText());
            c.setEventId(n.path("eventId").asText());
            c.setEventName(n.path("eventName").asText());
            c.setEventDescription(n.path("eventDescription").asText());
            c.setEventDate(n.path("eventDate").asText());
            c.setCompletionDate(n.path("completionDate").asText());
            c.setRecipientName(n.path("recipientName").asText());
            c.setRecipientEmail(n.path("recipientEmail").asText());
            c.setRecipientUniversityId(n.path("recipientUniversityId").asText());
            c.setRecipientDepartment(n.path("recipientDepartment").asText());
            c.setTicketId(n.path("ticketId").asText());
            c.setOrganizerName(n.path("organizerName").asText());
            c.setSignatoryName(n.path("signatoryName").asText());
            c.setSignatoryTitle(n.path("signatoryTitle").asText());
            c.setTemplateId(n.path("templateId").asText("classic-crest"));
            c.setIncludedFields(n.path("includedFields").asText("fullName,universityId,department"));
            c.setIssueDate(n.path("issueDate").asText());
            c.setIssuer(n.path("issuer").asText());
            c.setVerificationStatus(n.path("verificationStatus").asText("verified"));
            c.setHoursCompleted(n.path("hoursCompleted").asInt(4));
            list.add(c);
        }
        certRepo.saveAll(list);
    }

    private void seedApplications(JsonNode appsNode) {
        if (appRepo.count() > 0 || !appsNode.isArray()) return;
        List<OrganizerApplication> list = new ArrayList<>();
        for (JsonNode n : appsNode) {
            OrganizerApplication a = new OrganizerApplication();
            a.setId(n.path("id").asText());
            a.setApplicantName(n.path("applicantName").asText());
            a.setApplicantEmail(n.path("applicantEmail").asText());
            a.setOrganizationName(n.path("organizationName").asText());
            a.setCollege(n.path("department").asText(n.path("college").asText("Debre Birhan University")));
            a.setSubmittedAt(n.path("submittedAt").asText());
            a.setStatus(n.path("status").asText("pending"));
            list.add(a);
        }
        appRepo.saveAll(list);
    }

    private void seedLogs(JsonNode logsNode) {
        if (logRepo.count() > 0 || !logsNode.isArray()) return;
        List<GovernanceLog> list = new ArrayList<>();
        for (JsonNode n : logsNode) {
            list.add(new GovernanceLog(
                    n.path("id").asText(),
                    n.path("action").asText(),
                    n.path("actor").asText(),
                    n.path("timestamp").asText()
            ));
        }
        logRepo.saveAll(list);
    }

    private void seedDefaultUsers(JsonNode usersNode) {
        if (!usersNode.isArray()) return;
        for (JsonNode n : usersNode) {
            String email = n.path("email").asText("").trim();
            if (email.isBlank()) continue;
            String rawPassword = n.path("password").asText("1212");
            String hash = passwordEncoder.encode(rawPassword);

            var existing = userRepo.findByEmailIgnoreCase(email);
            if (existing.isEmpty()) {
                UserAccount u = new UserAccount();
                u.setId(n.path("id").asText());
                u.setName(n.path("name").asText());
                u.setEmail(email);
                u.setRole(n.path("role").asText("student"));
                u.setAccountGroup(n.path("accountGroup").asText("user"));
                u.setDepartment(n.path("department").asText("Computer Science"));
                u.setStudentIdNumber(n.path("studentIdNumber").asText());
                u.setYearLevel(textOrNull(n.path("yearLevel")));
                u.setOrganizationName(textOrNull(n.path("organizationName")));
                u.setVendorSubtype(textOrNull(n.path("vendorSubtype")));
                u.setVerificationStatus(textOrNull(n.path("verificationStatus")));
                u.setAuthProvider("local");
                u.setPasswordHash(hash);
                u.setCreatedAt("2026-12-01T08:00:00Z");
                userRepo.save(u);
            } else {
                UserAccount u = existing.get();
                if (!hash.equals(u.getPasswordHash())) {
                    u.setPasswordHash(hash);
                    userRepo.save(u);
                }
            }
        }
    }

    private JsonNode loadJsonResource(String path) throws IOException {
        try (InputStream is = DatabaseSeeder.class.getResourceAsStream(path)) {
            if (is == null) return null;
            return objectMapper.readTree(is);
        }
    }

    private String textOrNull(JsonNode node) {
        return (node == null || node.isMissingNode() || node.isNull()) ? null : node.asText();
    }

    private String contentTypeFor(String fileName) {
        String lower = fileName.toLowerCase(Locale.ROOT);
        if (lower.endsWith(".png")) return "image/png";
        if (lower.endsWith(".webp")) return "image/webp";
        if (lower.endsWith(".gif")) return "image/gif";
        if (lower.endsWith(".svg")) return "image/svg+xml";
        return "image/jpeg";
    }
}
