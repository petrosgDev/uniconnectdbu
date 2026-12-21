package et.edu.dbu.eventhub.infrastructure;

import et.edu.dbu.eventhub.domain.CampusEvent;
import et.edu.dbu.eventhub.domain.CampusEventRepository;
import et.edu.dbu.eventhub.infrastructure.database.SpringDataCampusEventRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public class CampusEventRepositoryImpl implements CampusEventRepository {

    private final SpringDataCampusEventRepository jpaRepository;

    public CampusEventRepositoryImpl(SpringDataCampusEventRepository jpaRepository) {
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
