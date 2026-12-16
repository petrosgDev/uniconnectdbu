package et.edu.dbu.eventhub.service;

import et.edu.dbu.eventhub.model.*;
import et.edu.dbu.eventhub.repository.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;

@Service
public class EventHubService {

    private final CampusEventRepository eventRepository;
    private final TicketRepository ticketRepository;
    private final CertificateRepository certificateRepository;
    private final OrganizerApplicationRepository applicationRepository;
    private final GovernanceLogRepository logRepository;

    private static final DateTimeFormatter LOG_FMT = DateTimeFormatter.ofPattern("MMM d, HH:mm", Locale.US);

    public EventHubService(
            CampusEventRepository eventRepository,
            TicketRepository ticketRepository,
            CertificateRepository certificateRepository,
            OrganizerApplicationRepository applicationRepository,
            GovernanceLogRepository logRepository) {
        this.eventRepository = eventRepository;
        this.ticketRepository = ticketRepository;
        this.certificateRepository = certificateRepository;
        this.applicationRepository = applicationRepository;
        this.logRepository = logRepository;
    }

    public List<CampusEvent> getAllEvents() {
        return eventRepository.findAll();
    }

    public Optional<CampusEvent> getEventById(String id) {
        return eventRepository.findById(id);
    }

    @Transactional
    public CampusEvent createEvent(CampusEvent input) {
        CampusEvent evt = new CampusEvent();
        evt.setId(input.getId() != null && !input.getId().isBlank()
                ? input.getId()
                : "evt-custom-" + System.currentTimeMillis());
        evt.setTitle(input.getTitle().trim());
        evt.setCategory(input.getCategory());
        evt.setDescription(input.getDescription().trim());
        evt.setLongDescription(
                input.getLongDescription() != null && !input.getLongDescription().isBlank()
                        ? input.getLongDescription().trim()
                        : input.getDescription().trim());
        evt.setDate(input.getDate());
        evt.setTime(input.getTime().trim());
        evt.setLocation(input.getLocation().trim());
        evt.setVenueZone(input.getVenueZone());
        evt.setOrganizer(input.getOrganizer().trim());
        evt.setOrganizerEmail(input.getOrganizerEmail() != null ? input.getOrganizerEmail() : "organizer@dbu.edu.et");
        evt.setOrganizerDepartment(input.getOrganizerDepartment() != null ? input.getOrganizerDepartment() : "Debre Birhan University");
        evt.setCapacity(Math.max(5, input.getCapacity()));
        evt.setRegisteredCount(0);
        evt.setAttendedCount(0);
        evt.setPriceEtb(Math.max(0, input.getPriceEtb()));
        evt.setImage(input.getImage() != null && !input.getImage().isBlank()
                ? input.getImage()
                : "https://www.dbu.edu.et/img/blog/797672422_1423631766397218_6977182206037746167_n__981528.jpeg");
        // Vendor proposals default to pending Student Affairs approval
        evt.setStatus("pending".equalsIgnoreCase(input.getStatus()) ? "pending" : "pending");
        evt.setTargetAudience(input.getTargetAudience() != null && !input.getTargetAudience().isBlank()
                ? input.getTargetAudience().trim()
                : "All DBU Students");
        evt.setRequiredResources(input.getRequiredResources());
        evt.setRegistrationDeadline(input.getRegistrationDeadline());
        evt.setCertificateAvailable(input.isCertificateAvailable());
        evt.setVendorSubtype(input.getVendorSubtype() != null && !input.getVendorSubtype().isBlank()
                ? input.getVendorSubtype()
                : "club");
        evt.setCreatedAt(LocalDate.now().toString());
        evt.setIsSampleData(false);
        evt.setHighlights(input.getHighlights() != null && !input.getHighlights().isEmpty()
                ? input.getHighlights()
                : List.of(
                        "Instant in-app QR ticket pass",
                        "On-site organizer check-in verification",
                        "Digital attendance record & certificate eligibility"
                ));

        CampusEvent saved = eventRepository.save(evt);
        recordLog("Published campus event \"" + saved.getTitle() + "\"", saved.getOrganizer());
        return saved;
    }

    @Transactional
    public Optional<CampusEvent> updateEvent(String id, CampusEvent input) {
        return eventRepository.findById(id).map(existing -> {
            if (input.getTitle() != null) existing.setTitle(input.getTitle().trim());
            if (input.getCategory() != null) existing.setCategory(input.getCategory());
            if (input.getDescription() != null) existing.setDescription(input.getDescription().trim());
            if (input.getLongDescription() != null && !input.getLongDescription().isBlank()) {
                existing.setLongDescription(input.getLongDescription().trim());
            }
            if (input.getDate() != null) existing.setDate(input.getDate());
            if (input.getTime() != null) existing.setTime(input.getTime().trim());
            if (input.getLocation() != null) existing.setLocation(input.getLocation().trim());
            if (input.getVenueZone() != null) existing.setVenueZone(input.getVenueZone());
            if (input.getOrganizer() != null) existing.setOrganizer(input.getOrganizer().trim());
            if (input.getOrganizerDepartment() != null) existing.setOrganizerDepartment(input.getOrganizerDepartment().trim());
            if (input.getCapacity() >= 5) existing.setCapacity(input.getCapacity());
            if (input.getPriceEtb() >= 0) existing.setPriceEtb(input.getPriceEtb());
            if (input.getImage() != null && !input.getImage().isBlank()) existing.setImage(input.getImage());
            if (input.getTargetAudience() != null) existing.setTargetAudience(input.getTargetAudience().trim());
            if (input.getRequiredResources() != null) existing.setRequiredResources(input.getRequiredResources().trim());
            if (input.getRegistrationDeadline() != null) existing.setRegistrationDeadline(input.getRegistrationDeadline().trim());
            if (input.getApprovalMethod() != null) existing.setApprovalMethod(input.getApprovalMethod());
            if (input.getEvidenceFileName() != null) existing.setEvidenceFileName(input.getEvidenceFileName());
            if (input.getEvidenceFileUrl() != null) existing.setEvidenceFileUrl(input.getEvidenceFileUrl());
            if (input.getApprovalMessage() != null) existing.setApprovalMessage(input.getApprovalMessage().trim());
            existing.setCertificateAvailable(input.isCertificateAvailable());
            if ("pending".equalsIgnoreCase(input.getStatus())) {
                existing.setStatus("pending");
                existing.setReviewNote(null);
            }
            return eventRepository.save(existing);
        });
    }

    @Transactional
    public Optional<CampusEvent> updateEventStatus(String id, String status) {
        return updateEventStatus(id, status, null);
    }

    @Transactional
    public Optional<CampusEvent> updateEventStatus(String id, String status, String reviewNote) {
        return eventRepository.findById(id).map(existing -> {
            existing.setStatus(status);
            if (reviewNote != null && !reviewNote.isBlank()) {
                existing.setReviewNote(reviewNote.trim());
            } else if ("approved".equalsIgnoreCase(status)) {
                existing.setReviewNote(null);
            }
            CampusEvent saved = eventRepository.save(existing);
            recordLog("Set event \"" + saved.getTitle() + "\" status to " + status, "Dr. Dawit Tesfaye");
            return saved;
        });
    }

    public List<Ticket> getAllTickets() {
        return ticketRepository.findAll();
    }

    @Transactional
    public Map<String, Object> registerForEvent(Map<String, String> req) {
        String eventId = req.get("eventId");
        String studentId = req.getOrDefault("studentId", "stu-dbu-001");
        String studentName = req.getOrDefault("studentName", "Abebe Kebede");
        String studentEmail = req.getOrDefault("studentEmail", "abebe.kebede@dbu.edu.et");
        String studentDepartment = req.getOrDefault("studentDepartment", "Software Engineering");

        Optional<CampusEvent> optEvent = eventRepository.findById(eventId);
        if (optEvent.isEmpty()) {
            return Map.of("ok", false, "message", "Event could not be found.");
        }

        CampusEvent evt = optEvent.get();
        List<Ticket> duplicates = ticketRepository.findByEventIdAndStudentEmailIgnoreCaseAndStatusNot(
                eventId, studentEmail, "cancelled");
        if (!duplicates.isEmpty()) {
            return Map.of("ok", false, "message", "You are already registered for this event.");
        }

        if (evt.getRegisteredCount() >= evt.getCapacity()) {
            return Map.of("ok", false, "message", "This event has reached full capacity.");
        }

        int salt = 0;
        String code = generateTicketCode(eventId, studentEmail, salt);
        while (ticketRepository.existsById(code)) {
            salt++;
            code = generateTicketCode(eventId, studentEmail, salt);
        }

        Ticket ticket = new Ticket();
        ticket.setId(code);
        ticket.setEventId(evt.getId());
        ticket.setEventTitle(evt.getTitle());
        ticket.setEventCategory(evt.getCategory());
        ticket.setEventDate(evt.getDate());
        ticket.setEventTime(evt.getTime());
        ticket.setVenue(evt.getLocation());
        ticket.setStudentId(studentId);
        ticket.setStudentName(studentName);
        ticket.setStudentEmail(studentEmail);
        ticket.setStudentDepartment(studentDepartment);
        ticket.setIssuedAt(Instant.now().toString());
        ticket.setStatus("valid");

        ticketRepository.save(ticket);
        evt.setRegisteredCount(Math.min(evt.getCapacity(), evt.getRegisteredCount() + 1));
        eventRepository.save(evt);

        return Map.of(
                "ok", true,
                "message", "Seat confirmed! Ticket " + ticket.getId() + " added to My Tickets.",
                "ticket", ticket
        );
    }

    @Transactional
    public boolean cancelTicket(String ticketId) {
        return ticketRepository.findById(ticketId).map(ticket -> {
            if (!"cancelled".equals(ticket.getStatus())) {
                ticket.setStatus("cancelled");
                ticketRepository.save(ticket);
                eventRepository.findById(ticket.getEventId()).ifPresent(evt -> {
                    evt.setRegisteredCount(Math.max(0, evt.getRegisteredCount() - 1));
                    eventRepository.save(evt);
                });
            }
            return true;
        }).orElse(false);
    }

    @Transactional
    public Map<String, Object> scanTicket(String rawTicketId) {
        String normalized = rawTicketId == null ? "" : rawTicketId.trim().toUpperCase(Locale.ROOT);
        if (normalized.isBlank()) {
            return Map.of(
                    "outcome", "not_found",
                    "message", "Enter or scan a Ticket ID (for example, DBU-2026-4819)."
            );
        }

        Optional<Ticket> optTicket = ticketRepository.findById(normalized);
        if (optTicket.isEmpty() || "cancelled".equals(optTicket.get().getStatus())) {
            return Map.of(
                    "outcome", "not_found",
                    "message", "Ticket \"" + normalized + "\" was not found in active registrations."
            );
        }

        Ticket ticket = optTicket.get();
        if ("checked_in".equals(ticket.getStatus())) {
            return Map.of(
                    "outcome", "already_used",
                    "message", "Already checked in for " + ticket.getStudentName() + " (" + ticket.getEventTitle() + ").",
                    "ticket", ticket
            );
        }

        ticket.setStatus("checked_in");
        ticket.setCheckedInAt(Instant.now().toString());
        ticketRepository.save(ticket);

        if (!certificateRepository.existsByEventIdAndRecipientNameIgnoreCase(ticket.getEventId(), ticket.getStudentName())) {
            Certificate cert = new Certificate();
            cert.setId("cert-" + System.currentTimeMillis());
            cert.setCertificateCode("CERT-" + ticket.getId());
            cert.setTitle("Certificate of Campus Participation");
            cert.setEventId(ticket.getEventId());
            cert.setEventName(ticket.getEventTitle());
            cert.setRecipientName(ticket.getStudentName());
            cert.setRecipientDepartment(ticket.getStudentDepartment() + ", DBU");
            cert.setIssueDate(LocalDate.now().toString());
            cert.setIssuer("EventHub DBU · Verified Attendance");
            cert.setVerificationStatus("verified");
            cert.setHoursCompleted(4);
            certificateRepository.save(cert);
        }

        return Map.of(
                "outcome", "valid",
                "message", "Verified & checked in: " + ticket.getStudentName() + " — " + ticket.getEventTitle() + ".",
                "ticket", ticket
        );
    }

    public List<Certificate> getAllCertificates() {
        return certificateRepository.findAll();
    }

    public List<OrganizerApplication> getAllApplications() {
        return applicationRepository.findAll();
    }

    @Transactional
    public Optional<OrganizerApplication> reviewApplication(String id, String decision) {
        return applicationRepository.findById(id).map(app -> {
            app.setStatus(decision);
            OrganizerApplication saved = applicationRepository.save(app);
            String verb = "approved".equalsIgnoreCase(decision) ? "Approved" : "Declined";
            recordLog(verb + " organizer application for " + saved.getOrganizationName(), "Dr. Tesfaye Hailu");
            return saved;
        });
    }

    public List<GovernanceLog> getAllLogs() {
        return logRepository.findAll();
    }

    private void recordLog(String action, String actor) {
        GovernanceLog log = new GovernanceLog(
                "log-" + System.currentTimeMillis(),
                action,
                actor,
                ZonedDateTime.now().format(LOG_FMT)
        );
        logRepository.save(log);
    }

    private String generateTicketCode(String eventId, String email, int salt) {
        String seed = eventId + ":" + email.toLowerCase(Locale.ROOT) + ":" + salt;
        int hash = (int) 2166136261L;
        for (int i = 0; i < seed.length(); i++) {
            hash ^= seed.charAt(i);
            hash *= 16777619;
        }
        int num = Math.abs(hash % 9000) + 1000;
        return "DBU-2026-" + num;
    }
}
