package et.edu.dbu.eventhub.repository;

import et.edu.dbu.eventhub.model.Certificate;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface CertificateRepository extends JpaRepository<Certificate, String> {
    boolean existsByEventIdAndRecipientNameIgnoreCase(String eventId, String recipientName);
}
