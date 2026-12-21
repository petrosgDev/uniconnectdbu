package et.edu.dbu.eventhub.presentation.controller;

import et.edu.dbu.eventhub.application.service.EventUseCaseService;
import et.edu.dbu.eventhub.domain.model.CampusEvent;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/events")
public class EventController {

    private final EventUseCaseService eventService;

    public EventController(EventUseCaseService eventService) {
        this.eventService = eventService;
    }

    @GetMapping
    public List<CampusEvent> listEvents() {
        return eventService.getAllEvents();
    }

    @GetMapping("/{id}")
    public ResponseEntity<CampusEvent> getEvent(@PathVariable String id) {
        return eventService.getEventById(id)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @PostMapping
    public ResponseEntity<CampusEvent> createEvent(@RequestBody CampusEvent payload) {
        return ResponseEntity.status(HttpStatus.CREATED).body(eventService.createEvent(payload));
    }

    @PutMapping("/{id}")
    public ResponseEntity<CampusEvent> updateEvent(@PathVariable String id, @RequestBody CampusEvent payload) {
        return eventService.updateEvent(id, payload)
                .map(ResponseEntity::ok)
                .orElseGet(() -> ResponseEntity.notFound().build());
    }

    @PatchMapping("/{id}/status")
    public ResponseEntity<CampusEvent> updateEventStatus(
            @PathVariable String id,
            @RequestBody Map<String, String> body) {
        String status = body.getOrDefault("status", "approved");
        String reviewNote = body.get("reviewNote");
        return eventService.updateEventStatus(id, status, reviewNote)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }
}
