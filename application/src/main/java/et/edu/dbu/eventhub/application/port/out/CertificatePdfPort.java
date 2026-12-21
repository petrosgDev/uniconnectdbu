package et.edu.dbu.eventhub.application.port.out;

import et.edu.dbu.eventhub.domain.model.Certificate;

/**
 * Outbound port for rendering PDF documents for verified certificates.
 */
public interface CertificatePdfPort {
    byte[] generatePdf(Certificate certificate);
}
