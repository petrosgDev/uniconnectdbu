package et.edu.dbu.eventhub.presentation.controller;

import org.springframework.core.io.ClassPathResource;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ResponseBody;

import java.util.Map;

@Controller
public class ApiRootController {

    private static final Map<String, Object> API_METADATA = Map.of(
            "service", "eventhub-dbu-api",
            "status", "ok",
            "health", "/api/health",
            "events", "/api/events"
    );

    @GetMapping("/api")
    @ResponseBody
    public Map<String, Object> apiRoot() {
        return API_METADATA;
    }

    @GetMapping("/")
    public Object root() {
        if (new ClassPathResource("static/index.html").exists()) {
            return "forward:/index.html";
        }
        return ResponseEntity.ok(API_METADATA);
    }
}
