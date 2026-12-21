package et.edu.dbu.eventhub.infrastructure.database;

import et.edu.dbu.eventhub.domain.CampusEvent;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SpringDataCampusEventRepository extends JpaRepository<CampusEvent, String> {
}
