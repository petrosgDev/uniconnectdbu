package et.edu.dbu.eventhub.application;

import et.edu.dbu.eventhub.domain.ValidationException;
import et.edu.dbu.eventhub.domain.CampusEvent;
import et.edu.dbu.eventhub.domain.CampusEventRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;

/**
 * Application use cases for campus event discovery, proposals, edits, and status governance.
 */
@Service
public class EventService {

    private static final String DEFAULT_EVENT_IMAGE =
            "https://www.dbu.edu.et/img/blog/797672422_1423631766397218_6977182206037746167_n__981528.jpeg";

    private final CampusEventRepository eventRepository;
    private final GovernanceService governanceService;

    public EventService(
            CampusEventRepository eventRepository,
            GovernanceService governanceService) {
        this.eventRepository = eventRepository;
        this.governanceService = governanceService;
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

    @Transactional
    public CampusEvent createEvent(CampusEvent input) {
        validateNewEvent(input);

        String title = input.getTitle().trim();
        String description = input.getDescription().trim();
        String orgEmail = ValidationSupport.nonBlankOr(input.getOrganizerEmail(), "organizer@dbu.edu.et");

        CampusEvent evt = new CampusEvent();
        evt.setId(input.getId() != null && !input.getId().isBlank()
                ? input.getId()
                : "evt-custom-" + System.currentTimeMillis());
        evt.setTitle(title);
        evt.setCategory(input.getCategory());
        evt.setDescription(description);
        evt.setLongDescription(ValidationSupport.nonBlankOr(input.getLongDescription(), description));
        evt.setDate(input.getDate().trim());
        evt.setTime(input.getTime().trim());
        evt.setLocation(input.getLocation().trim());
        evt.setVenueZone(input.getVenueZone());
        evt.setCampus(ValidationSupport.nonBlankOr(input.getCampus(), "Main Campus"));
        evt.setOrganizer(input.getOrganizer().trim());
        evt.setOrganizerEmail(orgEmail);
        evt.setOrganizerDepartment(ValidationSupport.nonBlankOr(input.getOrganizerDepartment(), "Debre Birhan University"));
        evt.setCapacity(input.getCapacity());
        evt.setRegisteredCount(0);
        evt.setAttendedCount(0);
        evt.setPriceEtb(input.getPriceEtb());
        evt.setImage(ValidationSupport.nonBlankOr(input.getImage(), DEFAULT_EVENT_IMAGE));
        evt.setStatus("pending");
        evt.setTargetAudience(ValidationSupport.nonBlankOr(input.getTargetAudience(), "All DBU Students"));
        evt.setRequiredResources(input.getRequiredResources());
        evt.setRegistrationDeadline(input.getRegistrationDeadline());
        evt.setCertificateAvailable(input.isCertificateAvailable());
        evt.setVendorSubtype(ValidationSupport.nonBlankOr(input.getVendorSubtype(), "club"));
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
        governanceService.recordLog("Published campus event \"" + saved.getTitle() + "\"", saved.getOrganizer());
        return saved;
    }

    @Transactional
    public Optional<CampusEvent> updateEvent(String id, CampusEvent input) {
        if (input != null && input.getCapacity() > 0 && (input.getCapacity() < 5 || input.getCapacity() > 5000)) {
            throw new ValidationException("Capacity must be between 5 and 5,000.");
        }
        if (input != null && input.getPriceEtb() < 0) {
            throw new ValidationException("Ticket price cannot be negative.");
        }
        return eventRepository.findById(id).map(existing -> {
            applyEventUpdates(existing, input);
            return eventRepository.save(existing);
        });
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
            governanceService.recordLog("Set event \"" + saved.getTitle() + "\" status to " + status, "Dr. Dawit Tesfaye");
            return saved;
        });
    }

    private void validateNewEvent(CampusEvent input) {
        if (input == null) {
            throw new ValidationException("Event payload is required.");
        }
        if (input.getTitle() == null || input.getTitle().trim().length() < 4) {
            throw new ValidationException("Event title must be at least 4 characters.");
        }
        if (input.getDescription() == null || input.getDescription().trim().length() < 16) {
            throw new ValidationException("Event description must be at least 16 characters.");
        }
        if (input.getDate() == null || !input.getDate().trim().matches("^\\d{4}-\\d{2}-\\d{2}$")) {
            throw new ValidationException("Event date must be in YYYY-MM-DD format.");
        }
        if (input.getTime() == null || input.getTime().trim().length() < 3) {
            throw new ValidationException("Event time is required.");
        }
        if (input.getLocation() == null || input.getLocation().trim().length() < 3) {
            throw new ValidationException("Event location must be at least 3 characters.");
        }
        if (input.getOrganizer() == null || input.getOrganizer().trim().length() < 2) {
            throw new ValidationException("Organizer name must be at least 2 characters.");
        }
        if (input.getCapacity() < 5 || input.getCapacity() > 5000) {
            throw new ValidationException("Capacity must be an integer between 5 and 5,000.");
        }
        if (input.getPriceEtb() < 0 || input.getPriceEtb() > 50000) {
            throw new ValidationException("Ticket price cannot be negative and must be 50,000 ETB or less.");
        }
        String orgEmail = ValidationSupport.nonBlankOr(input.getOrganizerEmail(), "organizer@dbu.edu.et");
        if (!ValidationSupport.isValidEmail(orgEmail)) {
            throw new ValidationException("Organizer email must be a valid email address.");
        }
    }

    private void applyEventUpdates(CampusEvent existing, CampusEvent input) {
        if (input == null) return;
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
        if (input.getCampus() != null) existing.setCampus(input.getCampus().trim());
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
    }
}
