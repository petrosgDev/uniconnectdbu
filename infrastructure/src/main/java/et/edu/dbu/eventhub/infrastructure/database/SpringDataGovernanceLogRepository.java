package et.edu.dbu.eventhub.infrastructure.database;

import et.edu.dbu.eventhub.domain.GovernanceLog;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SpringDataGovernanceLogRepository extends JpaRepository<GovernanceLog, String> {
}
