package et.edu.dbu.eventhub.domain.repository;

import et.edu.dbu.eventhub.domain.model.Certificate;

import java.util.List;
import java.util.Optional;

public interface CertificateRepository {
    List<Certificate> findAll();
    Certificate save(Certificate certificate);
    List<Certificate> saveAll(Iterable<Certificate> certificates);
    long count();
    Optional<Certificate> findByCertificateCodeIgnoreCase(String certificateCode);
    List<Certificate> findByEventId(String eventId);
    boolean existsByEventIdAndRecipientNameIgnoreCase(String eventId, String recipientName);
    boolean existsByEventIdAndRecipientEmailIgnoreCase(String eventId, String recipientEmail);
}
