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
    private final UserAccountRepository userAccountRepository;

    private static final DateTimeFormatter LOG_FMT = DateTimeFormatter.ofPattern("MMM d, HH:mm", Locale.US);

    public EventHubService(
            CampusEventRepository eventRepository,
            TicketRepository ticketRepository,
            CertificateRepository certificateRepository,
            OrganizerApplicationRepository applicationRepository,
            GovernanceLogRepository logRepository,
            UserAccountRepository userAccountRepository) {
        this.eventRepository = eventRepository;
        this.ticketRepository = ticketRepository;
        this.certificateRepository = certificateRepository;
        this.applicationRepository = applicationRepository;
        this.logRepository = logRepository;
        this.userAccountRepository = userAccountRepository;
    }

    public List<CampusEvent> getAllEvents() {
        List<CampusEvent> all = new ArrayList<>(eventRepository.findAll());
        all.sort(Comparator.comparing(
                CampusEvent::getCreatedAt,
                Comparator.nullsLast(Comparator.reverseOrder())));
        return all;
    }

    public Optional<CampusEvent> getEventById(String id) {
        return eventRepository.findById(id);
    }

    private static final java.util.regex.Pattern EMAIL_PATTERN =
            java.util.regex.Pattern.compile("^[^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}$");

    private static boolean isValidEmail(String email) {
        return email != null && email.length() <= 254 && EMAIL_PATTERN.matcher(email.trim()).matches();
    }

    @Transactional
    public CampusEvent createEvent(CampusEvent input) {
        if (input == null) {
            throw new IllegalArgumentException("Event payload is required.");
        }
        String title = input.getTitle() == null ? "" : input.getTitle().trim();
        if (title.length() < 4) {
            throw new IllegalArgumentException("Event title must be at least 4 characters.");
        }
        String description = input.getDescription() == null ? "" : input.getDescription().trim();
        if (description.length() < 16) {
            throw new IllegalArgumentException("Event description must be at least 16 characters.");
        }
        String date = input.getDate() == null ? "" : input.getDate().trim();
        if (!date.matches("^\\d{4}-\\d{2}-\\d{2}$")) {
            throw new IllegalArgumentException("Event date must be in YYYY-MM-DD format.");
        }
        String time = input.getTime() == null ? "" : input.getTime().trim();
        if (time.length() < 3) {
            throw new IllegalArgumentException("Event time is required.");
        }
        String location = input.getLocation() == null ? "" : input.getLocation().trim();
        if (location.length() < 3) {
            throw new IllegalArgumentException("Event location must be at least 3 characters.");
        }
        String organizer = input.getOrganizer() == null ? "" : input.getOrganizer().trim();
        if (organizer.length() < 2) {
            throw new IllegalArgumentException("Organizer name must be at least 2 characters.");
        }
        if (input.getCapacity() < 5 || input.getCapacity() > 5000) {
            throw new IllegalArgumentException("Capacity must be an integer between 5 and 5,000.");
        }
        if (input.getPriceEtb() < 0 || input.getPriceEtb() > 50000) {
            throw new IllegalArgumentException("Ticket price cannot be negative and must be 50,000 ETB or less.");
        }
        String orgEmail = input.getOrganizerEmail() != null ? input.getOrganizerEmail().trim() : "organizer@dbu.edu.et";
        if (!isValidEmail(orgEmail)) {
            throw new IllegalArgumentException("Organizer email must be a valid email address.");
        }

        CampusEvent evt = new CampusEvent();
        evt.setId(input.getId() != null && !input.getId().isBlank()
                ? input.getId()
                : "evt-custom-" + System.currentTimeMillis());
        evt.setTitle(title);
        evt.setCategory(input.getCategory());
        evt.setDescription(description);
        evt.setLongDescription(
                input.getLongDescription() != null && !input.getLongDescription().isBlank()
                        ? input.getLongDescription().trim()
                        : description);
        evt.setDate(date);
        evt.setTime(time);
        evt.setLocation(location);
        evt.setVenueZone(input.getVenueZone());
        evt.setOrganizer(organizer);
        evt.setOrganizerEmail(orgEmail);
        evt.setOrganizerDepartment(input.getOrganizerDepartment() != null ? input.getOrganizerDepartment() : "Debre Birhan University");
        evt.setCapacity(input.getCapacity());
        evt.setRegisteredCount(0);
        evt.setAttendedCount(0);
        evt.setPriceEtb(input.getPriceEtb());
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
        String studentName = req.getOrDefault("studentName", "").trim();
        String studentEmail = req.getOrDefault("studentEmail", "").trim();
        String studentDepartment = req.getOrDefault("studentDepartment", "Software Engineering").trim();

        if (eventId == null || eventId.isBlank()) {
            return Map.of("ok", false, "message", "Event ID is required.");
        }
        if (studentName.length() < 2) {
            return Map.of("ok", false, "message", "A valid student name is required.");
        }
        if (!isValidEmail(studentEmail)) {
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

        if (!certificateRepository.existsByEventIdAndRecipientNameIgnoreCase(ticket.getEventId(), ticket.getStudentName())) {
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

        return Map.of(
                "outcome", "valid",
                "message", "Verified & checked in: " + ticket.getStudentName() + " — " + ticket.getEventTitle() + ".",
                "ticket", ticket
        );
    }

    public List<Certificate> getAllCertificates() {
        return certificateRepository.findAll();
    }

    public Optional<Certificate> getCertificateByCode(String code) {
        if (code == null || code.isBlank()) return Optional.empty();
        return certificateRepository.findByCertificateCodeIgnoreCase(code.trim());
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
            Optional<UserAccount> userOpt = t.getStudentEmail() != null
                    ? userAccountRepository.findByEmailIgnoreCase(t.getStudentEmail())
                    : Optional.empty();

            String fullName = userOpt.map(UserAccount::getName)
                    .filter(s -> s != null && !s.isBlank())
                    .orElse(nonBlankOr(t.getStudentName(), "Verified Student"));
            String universityId = userOpt.map(UserAccount::getStudentIdNumber)
                    .filter(s -> s != null && !s.isBlank())
                    .orElse(nonBlankOr(t.getStudentId(), "DBU"));
            String email = userOpt.map(UserAccount::getEmail)
                    .filter(s -> s != null && !s.isBlank())
                    .orElse(nonBlankOr(t.getStudentEmail(), ""));
            String department = userOpt.map(UserAccount::getDepartment)
                    .filter(s -> s != null && !s.isBlank())
                    .orElse(nonBlankOr(t.getStudentDepartment(), "Debre Birhan University"));

            boolean alreadyIssued = (!email.isBlank()
                    && certificateRepository.existsByEventIdAndRecipientEmailIgnoreCase(eventId, email))
                    || certificateRepository.existsByEventIdAndRecipientNameIgnoreCase(eventId, fullName);
            if (alreadyIssued) {
                alreadyIssuedCount++;
            }

            Map<String, Object> row = new LinkedHashMap<>();
            row.put("ticketId", t.getId());
            row.put("fullName", fullName);
            row.put("universityId", universityId);
            row.put("email", email);
            row.put("department", department);
            row.put("registrationDate", nonBlankOr(t.getIssuedAt(), ""));
            row.put("attendanceStatus", t.getStatus());
            row.put("checkedInAt", nonBlankOr(t.getCheckedInAt(), ""));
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

        String certTitle = nonBlankOr(stringValue(req.get("certificateTitle"), null), "Certificate of Completion");
        String eventName = nonBlankOr(stringValue(req.get("eventName"), null), evt.getTitle());
        String eventDescription = nonBlankOr(stringValue(req.get("eventDescription"), null), evt.getDescription());
        String eventDate = nonBlankOr(stringValue(req.get("eventDate"), null), evt.getDate());
        String completionDate = nonBlankOr(stringValue(req.get("completionDate"), null), eventDate);
        String organizerName = nonBlankOr(stringValue(req.get("organizerName"), null), evt.getOrganizer());
        String signatoryName = nonBlankOr(stringValue(req.get("signatoryName"), null), organizerName);
        String signatoryTitle = nonBlankOr(stringValue(req.get("signatoryTitle"), null), "Authorized Event Signatory");
        String templateId = nonBlankOr(stringValue(req.get("templateId"), null), "classic-crest");
        String logoUrl = stringValue(req.get("logoUrl"), "");
        String signatureUrl = stringValue(req.get("signatureUrl"), "");
        String includedFields = normalizeIncludedFields(req.get("includedFields"));
        int hoursCompleted = parsePositiveInt(req.get("hoursCompleted"), 4);
        String issueDate = LocalDate.now().toString();

        List<Certificate> created = new ArrayList<>();
        int skippedCount = 0;

        for (Ticket t : eligibleTickets) {
            Optional<UserAccount> userOpt = t.getStudentEmail() != null
                    ? userAccountRepository.findByEmailIgnoreCase(t.getStudentEmail())
                    : Optional.empty();

            String fullName = userOpt.map(UserAccount::getName)
                    .filter(s -> s != null && !s.isBlank())
                    .orElse(nonBlankOr(t.getStudentName(), "Verified Student"));
            String universityId = userOpt.map(UserAccount::getStudentIdNumber)
                    .filter(s -> s != null && !s.isBlank())
                    .orElse(nonBlankOr(t.getStudentId(), "DBU"));
            String email = userOpt.map(UserAccount::getEmail)
                    .filter(s -> s != null && !s.isBlank())
                    .orElse(nonBlankOr(t.getStudentEmail(), ""));
            String department = userOpt.map(UserAccount::getDepartment)
                    .filter(s -> s != null && !s.isBlank())
                    .orElse(nonBlankOr(t.getStudentDepartment(), "Debre Birhan University"));

            boolean exists = (!email.isBlank()
                    && certificateRepository.existsByEventIdAndRecipientEmailIgnoreCase(eventId, email))
                    || certificateRepository.existsByEventIdAndRecipientNameIgnoreCase(eventId, fullName);
            if (exists) {
                skippedCount++;
                continue;
            }

            String uniqueCode = generateUniqueCertificateCode(eventId, email, t.getId());
            Certificate cert = new Certificate();
            cert.setId("cert-" + System.currentTimeMillis() + "-" + Math.abs(uniqueCode.hashCode() % 10000));
            cert.setCertificateCode(uniqueCode);
            cert.setTitle(certTitle);
            cert.setEventId(evt.getId());
            cert.setEventName(eventName);
            cert.setEventDescription(eventDescription);
            cert.setEventDate(eventDate);
            cert.setCompletionDate(completionDate);
            cert.setRecipientName(fullName);
            cert.setRecipientEmail(email);
            cert.setRecipientUniversityId(universityId);
            cert.setRecipientDepartment(department);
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

        recordLog("Generated " + created.size() + " certificates for \"" + eventName + "\" (" + templateId + ")", organizerName);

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

    private String nonBlankOr(String val, String fallback) {
        return (val != null && !val.isBlank()) ? val.trim() : fallback;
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
