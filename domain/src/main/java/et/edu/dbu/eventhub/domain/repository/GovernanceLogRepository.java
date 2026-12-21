package et.edu.dbu.eventhub.domain.repository;

import et.edu.dbu.eventhub.domain.model.GovernanceLog;

import java.util.List;

public interface GovernanceLogRepository {
    List<GovernanceLog> findAll();
    GovernanceLog save(GovernanceLog log);
    List<GovernanceLog> saveAll(Iterable<GovernanceLog> logs);
    long count();
}
