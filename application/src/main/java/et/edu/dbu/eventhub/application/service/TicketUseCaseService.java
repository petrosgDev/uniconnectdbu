package et.edu.dbu.eventhub.application.service;

import et.edu.dbu.eventhub.application.support.ValidationSupport;
import et.edu.dbu.eventhub.domain.model.CampusEvent;
import et.edu.dbu.eventhub.domain.model.Certificate;
import et.edu.dbu.eventhub.domain.model.Ticket;
import et.edu.dbu.eventhub.domain.model.UserAccount;
import et.edu.dbu.eventhub.domain.repository.CampusEventRepository;
import et.edu.dbu.eventhub.domain.repository.CertificateRepository;
import et.edu.dbu.eventhub.domain.repository.TicketRepository;
import et.edu.dbu.eventhub.domain.repository.UserAccountRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;

/**
 * Application use cases for student event registration, QR pass check-in, and ticket cancellation.
 */
@Service
public class TicketUseCaseService {

    private final TicketRepository ticketRepository;
    private final CampusEventRepository eventRepository;
    private final CertificateRepository certificateRepository;
    private final UserAccountRepository userAccountRepository;

    public TicketUseCaseService(
            TicketRepository ticketRepository,
            CampusEventRepository eventRepository,
            CertificateRepository certificateRepository,
            UserAccountRepository userAccountRepository) {
        this.ticketRepository = ticketRepository;
        this.eventRepository = eventRepository;
        this.certificateRepository = certificateRepository;
        this.userAccountRepository = userAccountRepository;
    }

    public List<Ticket> getAllTickets() {
        return ticketRepository.findAll();
    }

    @Transactional
    public Map<String, Object> registerForEvent(Map<String, String> req) {
        String eventId = req.get("eventId");
        String studentId = req.getOrDefault("studentId", "stu-dbu-001");
        String studentName = req.getOrDefault("studentName", "").trim();
        String studentEmail = req.getOrDefault("studentEmail", "").trim();
        String studentDepartment = req.getOrDefault("studentDepartment", "Software Engineering").trim();

        if (eventId == null || eventId.isBlank()) {
            return Map.of("ok", false, "message", "Event ID is required.");
        }
        if (studentName.length() < 2) {
            return Map.of("ok", false, "message", "A valid student name is required.");
        }
        if (!ValidationSupport.isValidEmail(studentEmail)) {
            return Map.of("ok", false, "message", "A valid email address is required to register.");
        }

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

        issueAttendanceCertificateIfMissing(ticket);

        return Map.of(
                "outcome", "valid",
                "message", "Verified & checked in: " + ticket.getStudentName() + " — " + ticket.getEventTitle() + ".",
                "ticket", ticket
        );
    }

    private void issueAttendanceCertificateIfMissing(Ticket ticket) {
        if (certificateRepository.existsByEventIdAndRecipientNameIgnoreCase(ticket.getEventId(), ticket.getStudentName())) {
            return;
        }
        Optional<UserAccount> account = userAccountRepository.findByEmailIgnoreCase(ticket.getStudentEmail());
        Optional<CampusEvent> evtOpt = eventRepository.findById(ticket.getEventId());
        String uniId = account.map(UserAccount::getStudentIdNumber)
                .filter(s -> s != null && !s.isBlank())
                .orElse(ticket.getStudentId() != null ? ticket.getStudentId() : "DBU");

        Certificate cert = new Certificate();
        cert.setId("cert-" + System.currentTimeMillis());
        cert.setCertificateCode("CERT-" + ticket.getId());
        cert.setTitle("Certificate of Campus Participation");
        cert.setEventId(ticket.getEventId());
        cert.setEventName(ticket.getEventTitle());
        cert.setEventDescription(evtOpt.map(CampusEvent::getDescription).orElse(""));
        cert.setEventDate(ticket.getEventDate());
        cert.setCompletionDate(ticket.getEventDate());
        cert.setRecipientName(ticket.getStudentName());
        cert.setRecipientEmail(ticket.getStudentEmail());
        cert.setRecipientUniversityId(uniId);
        cert.setRecipientDepartment(ticket.getStudentDepartment() + ", DBU");
        cert.setTicketId(ticket.getId());
        cert.setOrganizerName(evtOpt.map(CampusEvent::getOrganizer).orElse("Debre Birhan University"));
        cert.setSignatoryName("Office of Student Affairs");
        cert.setSignatoryTitle("Debre Birhan University");
        cert.setTemplateId("classic-crest");
        cert.setIncludedFields("fullName,universityId,department");
        cert.setIssueDate(LocalDate.now().toString());
        cert.setIssuer("UniConnect DBU · Verified Attendance");
        cert.setVerificationStatus("verified");
        cert.setHoursCompleted(4);
        certificateRepository.save(cert);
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
