package et.edu.dbu.eventhub.infrastructure.database;

import et.edu.dbu.eventhub.domain.Certificate;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface SpringDataCertificateRepository extends JpaRepository<Certificate, String> {
    Optional<Certificate> findByCertificateCodeIgnoreCase(String certificateCode);
    List<Certificate> findByEventId(String eventId);
    boolean existsByEventIdAndRecipientNameIgnoreCase(String eventId, String recipientName);
    boolean existsByEventIdAndRecipientEmailIgnoreCase(String eventId, String recipientEmail);
}
