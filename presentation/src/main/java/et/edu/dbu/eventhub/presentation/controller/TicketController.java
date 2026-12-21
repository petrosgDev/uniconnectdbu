package et.edu.dbu.eventhub.presentation.controller;

import et.edu.dbu.eventhub.application.service.TicketUseCaseService;
import et.edu.dbu.eventhub.domain.model.Ticket;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/tickets")
public class TicketController {

    private final TicketUseCaseService ticketService;

    public TicketController(TicketUseCaseService ticketService) {
        this.ticketService = ticketService;
    }

    @GetMapping
    public List<Ticket> listTickets() {
        return ticketService.getAllTickets();
    }

    @PostMapping("/register")
    public ResponseEntity<Map<String, Object>> registerTicket(@RequestBody Map<String, String> req) {
        return ResponseEntity.ok(ticketService.registerForEvent(req));
    }

    @PostMapping("/scan")
    public ResponseEntity<Map<String, Object>> scanTicket(@RequestBody Map<String, String> req) {
        return ResponseEntity.ok(ticketService.scanTicket(req.get("ticketId")));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> cancelTicket(@PathVariable String id) {
        boolean cancelled = ticketService.cancelTicket(id);
        return cancelled ? ResponseEntity.noContent().build() : ResponseEntity.notFound().build();
    }
}
