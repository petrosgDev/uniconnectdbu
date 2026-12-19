package et.edu.dbu.eventhub.repository;

import et.edu.dbu.eventhub.model.CampusEvent;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface CampusEventRepository extends JpaRepository<CampusEvent, String> {
}
