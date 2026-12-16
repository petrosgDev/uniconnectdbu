package et.edu.dbu.eventhub.repository;

import et.edu.dbu.eventhub.model.OrganizerApplication;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface OrganizerApplicationRepository extends JpaRepository<OrganizerApplication, String> {
}
