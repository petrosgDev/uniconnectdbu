package et.edu.dbu.eventhub.infrastructure;

import et.edu.dbu.eventhub.domain.Ticket;
import et.edu.dbu.eventhub.domain.TicketRepository;
import et.edu.dbu.eventhub.infrastructure.database.SpringDataTicketRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public class TicketRepositoryImpl implements TicketRepository {

    private final SpringDataTicketRepository jpaRepository;

    public TicketRepositoryImpl(SpringDataTicketRepository jpaRepository) {
        this.jpaRepository = jpaRepository;
    }

    @Override
    public List<Ticket> findAll() {
        return jpaRepository.findAll();
    }

    @Override
    public Optional<Ticket> findById(String id) {
        return jpaRepository.findById(id);
    }

    @Override
    public boolean existsById(String id) {
        return jpaRepository.existsById(id);
    }

    @Override
    public Ticket save(Ticket ticket) {
        return jpaRepository.save(ticket);
    }

    @Override
    public List<Ticket> saveAll(Iterable<Ticket> tickets) {
        return jpaRepository.saveAll(tickets);
    }

    @Override
    public long count() {
        return jpaRepository.count();
    }

    @Override
    public List<Ticket> findByEventId(String eventId) {
        return jpaRepository.findByEventId(eventId);
    }

    @Override
    public List<Ticket> findByEventIdAndStatus(String eventId, String status) {
        return jpaRepository.findByEventIdAndStatus(eventId, status);
    }

    @Override
    public List<Ticket> findByEventIdAndStudentEmailIgnoreCaseAndStatusNot(String eventId, String studentEmail, String status) {
        return jpaRepository.findByEventIdAndStudentEmailIgnoreCaseAndStatusNot(eventId, studentEmail, status);
    }
}
