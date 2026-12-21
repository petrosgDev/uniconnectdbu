package et.edu.dbu.eventhub.application.service;

import et.edu.dbu.eventhub.domain.model.GovernanceLog;
import et.edu.dbu.eventhub.domain.model.OrganizerApplication;
import et.edu.dbu.eventhub.domain.repository.GovernanceLogRepository;
import et.edu.dbu.eventhub.domain.repository.OrganizerApplicationRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Locale;
import java.util.Optional;

/**
 * Application use cases for organizer applications and Student Affairs governance audit logs.
 */
@Service
public class GovernanceUseCaseService {

    private static final DateTimeFormatter LOG_FMT = DateTimeFormatter.ofPattern("MMM d, HH:mm", Locale.US);

    private final OrganizerApplicationRepository applicationRepository;
    private final GovernanceLogRepository logRepository;

    public GovernanceUseCaseService(
            OrganizerApplicationRepository applicationRepository,
            GovernanceLogRepository logRepository) {
        this.applicationRepository = applicationRepository;
        this.logRepository = logRepository;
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

    public void recordLog(String action, String actor) {
        GovernanceLog log = new GovernanceLog(
                "log-" + System.currentTimeMillis(),
                action,
                actor,
                ZonedDateTime.now().format(LOG_FMT)
        );
        logRepository.save(log);
    }
}
