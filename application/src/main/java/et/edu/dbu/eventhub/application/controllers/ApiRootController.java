package et.edu.dbu.eventhub.application.controllers;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
public class ApiRootController {

    @GetMapping("/api")
    public Map<String, Object> apiRoot() {
        return Map.of(
                "service", "eventhub-dbu-api",
                "status", "ok",
                "health", "/api/health",
                "events", "/api/events"
        );
    }
}
