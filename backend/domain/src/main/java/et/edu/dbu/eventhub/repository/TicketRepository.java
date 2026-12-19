package et.edu.dbu.eventhub.repository;

import et.edu.dbu.eventhub.model.Ticket;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface TicketRepository extends JpaRepository<Ticket, String> {
    List<Ticket> findByEventId(String eventId);
    List<Ticket> findByEventIdAndStatus(String eventId, String status);
    List<Ticket> findByEventIdAndStudentEmailIgnoreCaseAndStatusNot(String eventId, String studentEmail, String status);
}
