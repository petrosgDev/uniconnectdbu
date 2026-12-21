package et.edu.dbu.eventhub.application;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import et.edu.dbu.eventhub.domain.CampusEvent;
import et.edu.dbu.eventhub.domain.PlatformCatalog;
import et.edu.dbu.eventhub.domain.PlatformCatalogRepository;
import et.edu.dbu.eventhub.domain.Ticket;
import et.edu.dbu.eventhub.domain.UserAccount;
import et.edu.dbu.eventhub.domain.UserAccountRepository;
import et.edu.dbu.eventhub.domain.ValidationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

/**
 * Application service for loading database-backed UI reference catalogs and
 * persisting shared platform state collections in the database.
 */
@Service
public class PlatformCatalogService {

    private static final Set<String> ALLOWED_STATE_KEYS = Set.of(
            "vendorProfile",
            "vendorProfilesByKey",
            "vendorFollowerRecords",
            "vendorPosts",
            "postComments",
            "venueRequests",
            "vendorAnnouncements",
            "vendorCertRequests",
            "completionReports",
            "studentNotifications",
            "studentFeedback",
            "adminVenues",
            "adminResources",
            "universityAnnouncements",
            "complaints",
            "systemSettings",
            "vendorStatusByEmail",
            "studentStatusByEmail"
    );

    private final PlatformCatalogRepository catalogRepository;
    private final EventService eventService;
    private final TicketService ticketService;
    private final CertificateService certificateService;
    private final GovernanceService governanceService;
    private final UserAccountRepository userAccountRepository;
    private final ObjectMapper objectMapper;

    public PlatformCatalogService(
            PlatformCatalogRepository catalogRepository,
            EventService eventService,
            TicketService ticketService,
            CertificateService certificateService,
            GovernanceService governanceService,
            UserAccountRepository userAccountRepository,
            ObjectMapper objectMapper) {
        this.catalogRepository = catalogRepository;
        this.eventService = eventService;
        this.ticketService = ticketService;
        this.certificateService = certificateService;
        this.governanceService = governanceService;
        this.userAccountRepository = userAccountRepository;
        this.objectMapper = objectMapper;
    }

    public Map<String, Object> getFullBootstrapPayload() {
        Map<String, Object> catalog = new LinkedHashMap<>();
        Map<String, Object> state = new LinkedHashMap<>();
        for (PlatformCatalog entry : catalogRepository.findAll()) {
            Object parsed = parseJson(entry.getPayloadJson());
            if ("state".equals(entry.getCategory())) {
                state.put(entry.getCatalogKey(), parsed);
            } else {
                catalog.put(entry.getCatalogKey(), parsed);
            }
        }
        List<CampusEvent> events = eventService.getAllEvents();
        List<Ticket> tickets = ticketService.getAllTickets();
        var certificates = certificateService.getAllCertificates();
        var applications = governanceService.getAllApplications();
        var logs = governanceService.getAllLogs();

        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("ok", true);
        payload.put("catalog", catalog);
        payload.put("state", state);
        payload.put("events", events);
        payload.put("tickets", tickets);
        payload.put("certificates", certificates);
        payload.put("organizerApplications", applications);
        payload.put("governanceLogs", logs);
        payload.put("stats", computeRealStats(events, tickets, applications, state));
        return payload;
    }

    private Map<String, Object> computeRealStats(
            List<CampusEvent> events,
            List<Ticket> tickets,
            List<et.edu.dbu.eventhub.domain.OrganizerApplication> applications,
            Map<String, Object> state) {
        Set<String> studentEmails = new HashSet<>();
        for (UserAccount u : userAccountRepository.findAll()) {
            if ("student".equalsIgnoreCase(u.getRole()) && u.getEmail() != null && !u.getEmail().isBlank()) {
                studentEmails.add(u.getEmail().trim().toLowerCase(Locale.ROOT));
            }
        }
        for (Ticket t : tickets) {
            if (!"cancelled".equalsIgnoreCase(t.getStatus())
                    && t.getStudentEmail() != null && !t.getStudentEmail().isBlank()) {
                studentEmails.add(t.getStudentEmail().trim().toLowerCase(Locale.ROOT));
            }
        }

        int eventsHostedCount = 0;
        Set<String> organizers = new HashSet<>();
        for (CampusEvent e : events) {
            if ("approved".equalsIgnoreCase(e.getStatus()) || "completed".equalsIgnoreCase(e.getStatus())) {
                eventsHostedCount++;
                if (e.getOrganizer() != null && !e.getOrganizer().isBlank()) {
                    organizers.add(e.getOrganizer().trim().toLowerCase(Locale.ROOT));
                }
            }
        }
        for (UserAccount u : userAccountRepository.findAll()) {
            if ("organizer".equalsIgnoreCase(u.getRole())) {
                String orgKey = (u.getOrganizationName() != null && !u.getOrganizationName().isBlank())
                        ? u.getOrganizationName()
                        : u.getName();
                if (orgKey != null && !orgKey.isBlank()) {
                    organizers.add(orgKey.trim().toLowerCase(Locale.ROOT));
                }
            }
        }
        for (var app : applications) {
            if ("approved".equalsIgnoreCase(app.getStatus())
                    && app.getOrganizationName() != null && !app.getOrganizationName().isBlank()) {
                organizers.add(app.getOrganizationName().trim().toLowerCase(Locale.ROOT));
            }
        }

        int satisfactionPct = 0;
        Object rawFeedback = state.get("studentFeedback");
        if (rawFeedback instanceof List<?> fbList && !fbList.isEmpty()) {
            double totalRating = 0;
            int count = 0;
            for (Object item : fbList) {
                if (item instanceof Map<?, ?> m && m.get("rating") instanceof Number n) {
                    totalRating += n.doubleValue();
                    count++;
                }
            }
            if (count > 0) {
                satisfactionPct = (int) Math.min(100, Math.max(0, Math.round((totalRating / count / 5.0) * 100.0)));
            }
        }

        return Map.of(
                "studentsCount", studentEmails.size(),
                "eventsHostedCount", eventsHostedCount,
                "organizersCount", organizers.size(),
                "satisfactionPct", satisfactionPct
        );
    }

    public Map<String, Object> getAllStateMap() {
        Map<String, Object> state = new LinkedHashMap<>();
        for (PlatformCatalog entry : catalogRepository.findByCategory("state")) {
            state.put(entry.getCatalogKey(), parseJson(entry.getPayloadJson()));
        }
        return state;
    }

    @Transactional
    public Map<String, Object> updateStateEntries(Map<String, Object> updates) {
        if (updates == null || updates.isEmpty()) {
            return Map.of("ok", true);
        }
        for (Map.Entry<String, Object> entry : updates.entrySet()) {
            String key = entry.getKey();
            if (!ALLOWED_STATE_KEYS.contains(key)) {
                continue;
            }
            try {
                String json = objectMapper.writeValueAsString(entry.getValue());
                catalogRepository.save(new PlatformCatalog(key, "state", json));
            } catch (JsonProcessingException e) {
                throw new ValidationException("Invalid JSON payload for state key: " + key);
            }
        }
        return Map.of("ok", true);
    }

    private Object parseJson(String raw) {
        try {
            return objectMapper.readValue(raw, Object.class);
        } catch (Exception e) {
            return raw;
        }
    }
}
