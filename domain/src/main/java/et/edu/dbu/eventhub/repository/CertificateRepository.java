package et.edu.dbu.eventhub.repository;

import et.edu.dbu.eventhub.model.Certificate;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface CertificateRepository extends JpaRepository<Certificate, String> {
    Optional<Certificate> findByCertificateCodeIgnoreCase(String certificateCode);
    List<Certificate> findByEventId(String eventId);
    boolean existsByEventIdAndRecipientNameIgnoreCase(String eventId, String recipientName);
    boolean existsByEventIdAndRecipientEmailIgnoreCase(String eventId, String recipientEmail);
}
