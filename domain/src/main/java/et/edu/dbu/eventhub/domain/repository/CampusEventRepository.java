package et.edu.dbu.eventhub.domain.repository;

import et.edu.dbu.eventhub.domain.model.CampusEvent;

import java.util.List;
import java.util.Optional;

public interface CampusEventRepository {
    List<CampusEvent> findAll();
    Optional<CampusEvent> findById(String id);
    CampusEvent save(CampusEvent event);
    List<CampusEvent> saveAll(Iterable<CampusEvent> events);
    long count();
}
