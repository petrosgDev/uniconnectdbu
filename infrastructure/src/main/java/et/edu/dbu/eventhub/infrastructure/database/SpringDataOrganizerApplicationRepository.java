package et.edu.dbu.eventhub.infrastructure.database;

import et.edu.dbu.eventhub.domain.OrganizerApplication;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SpringDataOrganizerApplicationRepository extends JpaRepository<OrganizerApplication, String> {
}
