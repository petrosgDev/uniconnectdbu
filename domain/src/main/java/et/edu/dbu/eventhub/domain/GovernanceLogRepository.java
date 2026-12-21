package et.edu.dbu.eventhub.domain;


import java.util.List;

public interface GovernanceLogRepository {
    List<GovernanceLog> findAll();
    GovernanceLog save(GovernanceLog log);
    List<GovernanceLog> saveAll(Iterable<GovernanceLog> logs);
    long count();
}
