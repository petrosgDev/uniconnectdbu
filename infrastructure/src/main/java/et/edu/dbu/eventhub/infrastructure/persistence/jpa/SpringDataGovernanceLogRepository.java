package et.edu.dbu.eventhub.infrastructure.persistence.jpa;

import et.edu.dbu.eventhub.domain.model.GovernanceLog;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SpringDataGovernanceLogRepository extends JpaRepository<GovernanceLog, String> {
}
