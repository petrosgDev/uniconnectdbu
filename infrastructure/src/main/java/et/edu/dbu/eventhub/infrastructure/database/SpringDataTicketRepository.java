package et.edu.dbu.eventhub.infrastructure.database;

import et.edu.dbu.eventhub.domain.Ticket;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface SpringDataTicketRepository extends JpaRepository<Ticket, String> {
    List<Ticket> findByEventId(String eventId);
    List<Ticket> findByEventIdAndStatus(String eventId, String status);
    List<Ticket> findByEventIdAndStudentEmailIgnoreCaseAndStatusNot(String eventId, String studentEmail, String status);
}
