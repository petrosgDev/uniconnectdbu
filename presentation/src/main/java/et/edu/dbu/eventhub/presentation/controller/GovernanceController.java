package et.edu.dbu.eventhub.presentation.controller;

import et.edu.dbu.eventhub.application.service.GovernanceUseCaseService;
import et.edu.dbu.eventhub.domain.model.GovernanceLog;
import et.edu.dbu.eventhub.domain.model.OrganizerApplication;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/admin")
public class GovernanceController {

    private final GovernanceUseCaseService governanceService;

    public GovernanceController(GovernanceUseCaseService governanceService) {
        this.governanceService = governanceService;
    }

    @GetMapping("/applications")
    public List<OrganizerApplication> listApplications() {
        return governanceService.getAllApplications();
    }

    @PatchMapping("/applications/{id}")
    public ResponseEntity<OrganizerApplication> reviewApplication(
            @PathVariable String id,
            @RequestBody Map<String, String> body) {
        String status = body.getOrDefault("status", "approved");
        return governanceService.reviewApplication(id, status)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @GetMapping("/logs")
    public List<GovernanceLog> listLogs() {
        return governanceService.getAllLogs();
    }
}
