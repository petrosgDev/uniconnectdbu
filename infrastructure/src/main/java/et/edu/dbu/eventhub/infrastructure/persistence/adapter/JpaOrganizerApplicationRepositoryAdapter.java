package et.edu.dbu.eventhub.infrastructure.persistence.adapter;

import et.edu.dbu.eventhub.domain.model.OrganizerApplication;
import et.edu.dbu.eventhub.domain.repository.OrganizerApplicationRepository;
import et.edu.dbu.eventhub.infrastructure.persistence.jpa.SpringDataOrganizerApplicationRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public class JpaOrganizerApplicationRepositoryAdapter implements OrganizerApplicationRepository {

    private final SpringDataOrganizerApplicationRepository jpaRepository;

    public JpaOrganizerApplicationRepositoryAdapter(SpringDataOrganizerApplicationRepository jpaRepository) {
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
