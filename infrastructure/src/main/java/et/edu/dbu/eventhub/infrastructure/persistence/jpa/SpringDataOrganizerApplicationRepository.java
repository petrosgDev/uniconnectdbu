package et.edu.dbu.eventhub.infrastructure.persistence.jpa;

import et.edu.dbu.eventhub.domain.model.OrganizerApplication;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SpringDataOrganizerApplicationRepository extends JpaRepository<OrganizerApplication, String> {
}
