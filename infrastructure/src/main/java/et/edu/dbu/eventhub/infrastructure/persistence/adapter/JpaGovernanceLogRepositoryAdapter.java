package et.edu.dbu.eventhub.infrastructure.persistence.adapter;

import et.edu.dbu.eventhub.domain.model.GovernanceLog;
import et.edu.dbu.eventhub.domain.repository.GovernanceLogRepository;
import et.edu.dbu.eventhub.infrastructure.persistence.jpa.SpringDataGovernanceLogRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public class JpaGovernanceLogRepositoryAdapter implements GovernanceLogRepository {

    private final SpringDataGovernanceLogRepository jpaRepository;

    public JpaGovernanceLogRepositoryAdapter(SpringDataGovernanceLogRepository jpaRepository) {
        this.jpaRepository = jpaRepository;
    }

    @Override
    public List<GovernanceLog> findAll() {
        return jpaRepository.findAll();
    }

    @Override
    public GovernanceLog save(GovernanceLog log) {
        return jpaRepository.save(log);
    }

    @Override
    public List<GovernanceLog> saveAll(Iterable<GovernanceLog> logs) {
        return jpaRepository.saveAll(logs);
    }

    @Override
    public long count() {
        return jpaRepository.count();
    }
}
