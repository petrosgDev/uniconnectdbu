package et.edu.dbu.eventhub.infrastructure;

import et.edu.dbu.eventhub.domain.GovernanceLog;
import et.edu.dbu.eventhub.domain.GovernanceLogRepository;
import et.edu.dbu.eventhub.infrastructure.database.SpringDataGovernanceLogRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public class GovernanceLogRepositoryImpl implements GovernanceLogRepository {

    private final SpringDataGovernanceLogRepository jpaRepository;

    public GovernanceLogRepositoryImpl(SpringDataGovernanceLogRepository jpaRepository) {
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
