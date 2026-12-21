package et.edu.dbu.eventhub.domain.repository;

import et.edu.dbu.eventhub.domain.model.Ticket;

import java.util.List;
import java.util.Optional;

public interface TicketRepository {
    List<Ticket> findAll();
    Optional<Ticket> findById(String id);
    boolean existsById(String id);
    Ticket save(Ticket ticket);
    List<Ticket> saveAll(Iterable<Ticket> tickets);
    long count();
    List<Ticket> findByEventId(String eventId);
    List<Ticket> findByEventIdAndStatus(String eventId, String status);
    List<Ticket> findByEventIdAndStudentEmailIgnoreCaseAndStatusNot(String eventId, String studentEmail, String status);
}
