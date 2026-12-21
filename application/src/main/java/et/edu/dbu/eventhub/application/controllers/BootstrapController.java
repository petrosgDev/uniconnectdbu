package et.edu.dbu.eventhub.application.controllers;

import et.edu.dbu.eventhub.application.PlatformCatalogService;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api")
public class BootstrapController {

    private final PlatformCatalogService catalogService;

    public BootstrapController(PlatformCatalogService catalogService) {
        this.catalogService = catalogService;
    }

    @GetMapping("/bootstrap")
    public Map<String, Object> bootstrap() {
        return catalogService.getFullBootstrapPayload();
    }

    @GetMapping("/state")
    public Map<String, Object> getState() {
        return catalogService.getAllStateMap();
    }

    @PutMapping("/state")
    public Map<String, Object> updateState(@RequestBody Map<String, Object> updates) {
        return catalogService.updateStateEntries(updates);
    }
}
