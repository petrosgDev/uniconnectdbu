package et.edu.dbu.eventhub.infrastructure;

import et.edu.dbu.eventhub.domain.Certificate;
import et.edu.dbu.eventhub.domain.CertificateRepository;
import et.edu.dbu.eventhub.infrastructure.database.SpringDataCertificateRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public class CertificateRepositoryImpl implements CertificateRepository {

    private final SpringDataCertificateRepository jpaRepository;

    public CertificateRepositoryImpl(SpringDataCertificateRepository jpaRepository) {
        this.jpaRepository = jpaRepository;
    }

    @Override
    public List<Certificate> findAll() {
        return jpaRepository.findAll();
    }

    @Override
    public Certificate save(Certificate certificate) {
        return jpaRepository.save(certificate);
    }

    @Override
    public List<Certificate> saveAll(Iterable<Certificate> certificates) {
        return jpaRepository.saveAll(certificates);
    }

    @Override
    public long count() {
        return jpaRepository.count();
    }

    @Override
    public Optional<Certificate> findByCertificateCodeIgnoreCase(String certificateCode) {
        return jpaRepository.findByCertificateCodeIgnoreCase(certificateCode);
    }

    @Override
    public List<Certificate> findByEventId(String eventId) {
        return jpaRepository.findByEventId(eventId);
    }

    @Override
    public boolean existsByEventIdAndRecipientNameIgnoreCase(String eventId, String recipientName) {
        return jpaRepository.existsByEventIdAndRecipientNameIgnoreCase(eventId, recipientName);
    }

    @Override
    public boolean existsByEventIdAndRecipientEmailIgnoreCase(String eventId, String recipientEmail) {
        return jpaRepository.existsByEventIdAndRecipientEmailIgnoreCase(eventId, recipientEmail);
    }
}
