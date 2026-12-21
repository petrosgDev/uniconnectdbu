package et.edu.dbu.eventhub.infrastructure;

import et.edu.dbu.eventhub.domain.OrganizerApplication;
import et.edu.dbu.eventhub.domain.OrganizerApplicationRepository;
import et.edu.dbu.eventhub.infrastructure.database.SpringDataOrganizerApplicationRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public class OrganizerApplicationRepositoryImpl implements OrganizerApplicationRepository {

    private final SpringDataOrganizerApplicationRepository jpaRepository;

    public OrganizerApplicationRepositoryImpl(SpringDataOrganizerApplicationRepository jpaRepository) {
        this.jpaRepository = jpaRepository;
    }

    @Override
    public List<OrganizerApplication> findAll() {
        return jpaRepository.findAll();
    }

    @Override
    public Optional<OrganizerApplication> findById(String id) {
        return jpaRepository.findById(id);
    }

    @Override
    public OrganizerApplication save(OrganizerApplication application) {
        return jpaRepository.save(application);
    }

    @Override
    public List<OrganizerApplication> saveAll(Iterable<OrganizerApplication> applications) {
        return jpaRepository.saveAll(applications);
    }

    @Override
    public long count() {
        return jpaRepository.count();
    }
}
