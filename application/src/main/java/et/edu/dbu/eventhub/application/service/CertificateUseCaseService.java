package et.edu.dbu.eventhub.application.service;

import et.edu.dbu.eventhub.application.port.out.CertificatePdfPort;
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

import java.time.LocalDate;
import java.util.*;

/**
 * Application use cases for verified participant discovery, batch certificate issuance,
 * credential verification, and PDF generation.
 */
@Service
public class CertificateUseCaseService {

    private final CertificateRepository certificateRepository;
    private final CampusEventRepository eventRepository;
    private final TicketRepository ticketRepository;
    private final UserAccountRepository userAccountRepository;
    private final GovernanceUseCaseService governanceService;
    private final CertificatePdfPort certificatePdfPort;

    public CertificateUseCaseService(
            CertificateRepository certificateRepository,
            CampusEventRepository eventRepository,
            TicketRepository ticketRepository,
            UserAccountRepository userAccountRepository,
            GovernanceUseCaseService governanceService,
            CertificatePdfPort certificatePdfPort) {
        this.certificateRepository = certificateRepository;
        this.eventRepository = eventRepository;
        this.ticketRepository = ticketRepository;
        this.userAccountRepository = userAccountRepository;
        this.governanceService = governanceService;
        this.certificatePdfPort = certificatePdfPort;
    }

    public List<Certificate> getAllCertificates() {
        return certificateRepository.findAll();
    }

    public Optional<Certificate> getCertificateByCode(String code) {
        if (code == null || code.isBlank()) return Optional.empty();
        return certificateRepository.findByCertificateCodeIgnoreCase(code.trim());
    }

    public Optional<byte[]> generateCertificatePdf(String code) {
        return getCertificateByCode(code).map(certificatePdfPort::generatePdf);
    }

    public Map<String, Object> getEligibleParticipants(String eventId) {
        Optional<CampusEvent> optEvent = eventRepository.findById(eventId);
        if (optEvent.isEmpty()) {
            return Map.of("ok", false, "message", "Event not found.");
        }
        CampusEvent evt = optEvent.get();
        List<Ticket> allTickets = ticketRepository.findByEventId(eventId);
        long totalRegistered = allTickets.stream()
                .filter(t -> !"cancelled".equalsIgnoreCase(t.getStatus()))
                .count();

        List<Map<String, Object>> participants = new ArrayList<>();
        int alreadyIssuedCount = 0;

        for (Ticket t : allTickets) {
            if (!"checked_in".equalsIgnoreCase(t.getStatus())) {
                continue;
            }
            ResolvedParticipant p = resolveParticipant(t);
            boolean alreadyIssued = certificateExistsForParticipant(eventId, p);
            if (alreadyIssued) {
                alreadyIssuedCount++;
            }

            Map<String, Object> row = new LinkedHashMap<>();
            row.put("ticketId", t.getId());
            row.put("fullName", p.fullName());
            row.put("universityId", p.universityId());
            row.put("email", p.email());
            row.put("department", p.department());
            row.put("registrationDate", ValidationSupport.nonBlankOr(t.getIssuedAt(), ""));
            row.put("attendanceStatus", t.getStatus());
            row.put("checkedInAt", ValidationSupport.nonBlankOr(t.getCheckedInAt(), ""));
            row.put("alreadyIssued", alreadyIssued);
            participants.add(row);
        }

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("ok", true);
        result.put("eventId", evt.getId());
        result.put("eventTitle", evt.getTitle());
        result.put("totalRegisteredCount", totalRegistered);
        result.put("eligibleCount", participants.size());
        result.put("alreadyIssuedCount", alreadyIssuedCount);
        result.put("pendingIssueCount", Math.max(0, participants.size() - alreadyIssuedCount));
        result.put("participants", participants);
        return result;
    }

    @Transactional
    public Map<String, Object> generateCertificatesBatch(Map<String, Object> req) {
        String eventId = stringValue(req.get("eventId"), "");
        Optional<CampusEvent> optEvent = eventRepository.findById(eventId);
        if (optEvent.isEmpty()) {
            return Map.of("ok", false, "message", "Selected event could not be found.");
        }

        CampusEvent evt = optEvent.get();
        if (!"approved".equalsIgnoreCase(evt.getStatus()) && !"completed".equalsIgnoreCase(evt.getStatus())) {
            return Map.of("ok", false, "message", "Certificates can only be generated for approved or completed events.");
        }

        List<Ticket> eligibleTickets = ticketRepository.findByEventIdAndStatus(eventId, "checked_in");
        if (eligibleTickets.isEmpty()) {
            return Map.of(
                    "ok", false,
                    "message", "No eligible participants found. Only participants with verified QR attendance (checked_in) can receive certificates."
            );
        }

        String certTitle = ValidationSupport.nonBlankOr(stringValue(req.get("certificateTitle"), null), "Certificate of Completion");
        String eventName = ValidationSupport.nonBlankOr(stringValue(req.get("eventName"), null), evt.getTitle());
        String eventDescription = ValidationSupport.nonBlankOr(stringValue(req.get("eventDescription"), null), evt.getDescription());
        String eventDate = ValidationSupport.nonBlankOr(stringValue(req.get("eventDate"), null), evt.getDate());
        String completionDate = ValidationSupport.nonBlankOr(stringValue(req.get("completionDate"), null), eventDate);
        String organizerName = ValidationSupport.nonBlankOr(stringValue(req.get("organizerName"), null), evt.getOrganizer());
        String signatoryName = ValidationSupport.nonBlankOr(stringValue(req.get("signatoryName"), null), organizerName);
        String signatoryTitle = ValidationSupport.nonBlankOr(stringValue(req.get("signatoryTitle"), null), "Authorized Event Signatory");
        String templateId = ValidationSupport.nonBlankOr(stringValue(req.get("templateId"), null), "classic-crest");
        String logoUrl = stringValue(req.get("logoUrl"), "");
        String signatureUrl = stringValue(req.get("signatureUrl"), "");
        String includedFields = normalizeIncludedFields(req.get("includedFields"));
        int hoursCompleted = parsePositiveInt(req.get("hoursCompleted"), 4);
        String issueDate = LocalDate.now().toString();

        List<Certificate> created = new ArrayList<>();
        int skippedCount = 0;

        for (Ticket t : eligibleTickets) {
            ResolvedParticipant p = resolveParticipant(t);
            if (certificateExistsForParticipant(eventId, p)) {
                skippedCount++;
                continue;
            }

            String uniqueCode = generateUniqueCertificateCode(eventId, p.email(), t.getId());
            Certificate cert = new Certificate();
            cert.setId("cert-" + System.currentTimeMillis() + "-" + Math.abs(uniqueCode.hashCode() % 10000));
            cert.setCertificateCode(uniqueCode);
            cert.setTitle(certTitle);
            cert.setEventId(evt.getId());
            cert.setEventName(eventName);
            cert.setEventDescription(eventDescription);
            cert.setEventDate(eventDate);
            cert.setCompletionDate(completionDate);
            cert.setRecipientName(p.fullName());
            cert.setRecipientEmail(p.email());
            cert.setRecipientUniversityId(p.universityId());
            cert.setRecipientDepartment(p.department());
            cert.setTicketId(t.getId());
            cert.setOrganizerName(organizerName);
            cert.setSignatoryName(signatoryName);
            cert.setSignatoryTitle(signatoryTitle);
            cert.setTemplateId(templateId);
            cert.setLogoUrl(logoUrl);
            cert.setSignatureUrl(signatureUrl);
            cert.setIncludedFields(includedFields);
            cert.setIssueDate(issueDate);
            cert.setIssuer(organizerName + " · Debre Birhan University");
            cert.setVerificationStatus("verified");
            cert.setHoursCompleted(hoursCompleted);
            created.add(certificateRepository.save(cert));
        }

        governanceService.recordLog(
                "Generated " + created.size() + " certificates for \"" + eventName + "\" (" + templateId + ")",
                organizerName
        );

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("ok", true);
        response.put("generatedCount", created.size());
        response.put("skippedCount", skippedCount);
        response.put("eligibleCount", eligibleTickets.size());
        response.put("certificates", created);
        response.put("message", created.isEmpty()
                ? "All " + eligibleTickets.size() + " eligible participants already have certificates for this event."
                : "Generated " + created.size() + " personalized certificates for verified attendees.");
        return response;
    }

    private ResolvedParticipant resolveParticipant(Ticket ticket) {
        Optional<UserAccount> userOpt = ticket.getStudentEmail() != null
                ? userAccountRepository.findByEmailIgnoreCase(ticket.getStudentEmail())
                : Optional.empty();

        String fullName = userOpt.map(UserAccount::getName)
                .filter(s -> s != null && !s.isBlank())
                .orElse(ValidationSupport.nonBlankOr(ticket.getStudentName(), "Verified Student"));
        String universityId = userOpt.map(UserAccount::getStudentIdNumber)
                .filter(s -> s != null && !s.isBlank())
                .orElse(ValidationSupport.nonBlankOr(ticket.getStudentId(), "DBU"));
        String email = userOpt.map(UserAccount::getEmail)
                .filter(s -> s != null && !s.isBlank())
                .orElse(ValidationSupport.nonBlankOr(ticket.getStudentEmail(), ""));
        String department = userOpt.map(UserAccount::getDepartment)
                .filter(s -> s != null && !s.isBlank())
                .orElse(ValidationSupport.nonBlankOr(ticket.getStudentDepartment(), "Debre Birhan University"));

        return new ResolvedParticipant(fullName, universityId, email, department);
    }

    private boolean certificateExistsForParticipant(String eventId, ResolvedParticipant p) {
        return (!p.email().isBlank()
                && certificateRepository.existsByEventIdAndRecipientEmailIgnoreCase(eventId, p.email()))
                || certificateRepository.existsByEventIdAndRecipientNameIgnoreCase(eventId, p.fullName());
    }

    private String generateUniqueCertificateCode(String eventId, String email, String ticketId) {
        int salt = 0;
        while (true) {
            String seed = eventId + ":" + email + ":" + ticketId + ":" + salt;
            int hash = Math.abs(seed.hashCode() % 90000) + 10000;
            String candidate = "CERT-DBU-2026-" + hash;
            if (certificateRepository.findByCertificateCodeIgnoreCase(candidate).isEmpty()) {
                return candidate;
            }
            salt++;
        }
    }

    private String normalizeIncludedFields(Object raw) {
        Set<String> fields = new LinkedHashSet<>();
        fields.add("fullName");
        if (raw instanceof Collection<?> col) {
            for (Object o : col) {
                if (o != null && !o.toString().isBlank()) fields.add(o.toString().trim());
            }
        } else if (raw != null && !raw.toString().isBlank()) {
            for (String s : raw.toString().split(",")) {
                if (!s.isBlank()) fields.add(s.trim());
            }
        } else {
            fields.add("universityId");
            fields.add("department");
        }
        return String.join(",", fields);
    }

    private int parsePositiveInt(Object raw, int fallback) {
        if (raw == null) return fallback;
        try {
            int val = Integer.parseInt(raw.toString().trim());
            return Math.max(1, Math.min(200, val));
        } catch (NumberFormatException e) {
            return fallback;
        }
    }

    private String stringValue(Object val, String fallback) {
        if (val == null) return fallback;
        String str = val.toString().trim();
        return str.isEmpty() ? fallback : str;
    }

    private record ResolvedParticipant(String fullName, String universityId, String email, String department) {}
}
