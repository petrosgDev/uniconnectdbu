package et.edu.dbu.eventhub.infrastructure.persistence.adapter;

import et.edu.dbu.eventhub.domain.model.Ticket;
import et.edu.dbu.eventhub.domain.repository.TicketRepository;
import et.edu.dbu.eventhub.infrastructure.persistence.jpa.SpringDataTicketRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public class JpaTicketRepositoryAdapter implements TicketRepository {

    private final SpringDataTicketRepository jpaRepository;

    public JpaTicketRepositoryAdapter(SpringDataTicketRepository jpaRepository) {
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
