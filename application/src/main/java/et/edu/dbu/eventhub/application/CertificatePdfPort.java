package et.edu.dbu.eventhub.application;

import et.edu.dbu.eventhub.domain.Certificate;

/**
 * Outbound port for rendering PDF documents for verified certificates.
 */
public interface CertificatePdfPort {
    byte[] generatePdf(Certificate certificate);
}
