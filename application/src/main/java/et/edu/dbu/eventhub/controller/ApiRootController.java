package et.edu.dbu.eventhub.controller;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
public class ApiRootController {

    @GetMapping("/")
    public Map<String, Object> root() {
        return Map.of(
                "service", "eventhub-dbu-api",
                "status", "ok",
                "health", "/api/health",
                "events", "/api/events"
        );
    }
}
