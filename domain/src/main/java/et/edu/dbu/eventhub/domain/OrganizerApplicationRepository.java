package et.edu.dbu.eventhub.domain;


import java.util.List;
import java.util.Optional;

public interface OrganizerApplicationRepository {
    List<OrganizerApplication> findAll();
    Optional<OrganizerApplication> findById(String id);
    OrganizerApplication save(OrganizerApplication application);
    List<OrganizerApplication> saveAll(Iterable<OrganizerApplication> applications);
    long count();
}
