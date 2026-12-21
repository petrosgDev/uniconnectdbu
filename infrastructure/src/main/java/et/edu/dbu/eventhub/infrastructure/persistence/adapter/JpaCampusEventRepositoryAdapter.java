package et.edu.dbu.eventhub.infrastructure.persistence.adapter;

import et.edu.dbu.eventhub.domain.model.CampusEvent;
import et.edu.dbu.eventhub.domain.repository.CampusEventRepository;
import et.edu.dbu.eventhub.infrastructure.persistence.jpa.SpringDataCampusEventRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public class JpaCampusEventRepositoryAdapter implements CampusEventRepository {

    private final SpringDataCampusEventRepository jpaRepository;

    public JpaCampusEventRepositoryAdapter(SpringDataCampusEventRepository jpaRepository) {
        this.jpaRepository = jpaRepository;
    }

    @Override
    public List<CampusEvent> findAll() {
        return jpaRepository.findAll();
    }

    @Override
    public Optional<CampusEvent> findById(String id) {
        return jpaRepository.findById(id);
    }

    @Override
    public CampusEvent save(CampusEvent event) {
        return jpaRepository.save(event);
    }

    @Override
    public List<CampusEvent> saveAll(Iterable<CampusEvent> events) {
        return jpaRepository.saveAll(events);
    }

    @Override
    public long count() {
        return jpaRepository.count();
    }
}
