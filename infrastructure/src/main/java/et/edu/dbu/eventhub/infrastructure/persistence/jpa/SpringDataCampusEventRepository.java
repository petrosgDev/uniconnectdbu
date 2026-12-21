package et.edu.dbu.eventhub.infrastructure.persistence.jpa;

import et.edu.dbu.eventhub.domain.model.CampusEvent;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SpringDataCampusEventRepository extends JpaRepository<CampusEvent, String> {
}
