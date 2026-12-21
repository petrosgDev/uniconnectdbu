package et.edu.dbu.eventhub.presentation.controller;

import et.edu.dbu.eventhub.application.service.CertificateUseCaseService;
import et.edu.dbu.eventhub.domain.model.Certificate;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api")
public class CertificateController {

    private final CertificateUseCaseService certificateService;

    public CertificateController(CertificateUseCaseService certificateService) {
        this.certificateService = certificateService;
    }

    @GetMapping("/certificates")
    public List<Certificate> listCertificates() {
        return certificateService.getAllCertificates();
    }

    @GetMapping("/events/{eventId}/eligible-participants")
    public ResponseEntity<Map<String, Object>> listEligibleParticipants(@PathVariable String eventId) {
        Map<String, Object> summary = certificateService.getEligibleParticipants(eventId);
        if (!Boolean.TRUE.equals(summary.get("ok"))) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(summary);
        }
        return ResponseEntity.ok(summary);
    }

    @PostMapping("/certificates/generate")
    public ResponseEntity<Map<String, Object>> generateCertificates(@RequestBody Map<String, Object> payload) {
        Map<String, Object> result = certificateService.generateCertificatesBatch(payload);
        if (!Boolean.TRUE.equals(result.get("ok"))) {
            return ResponseEntity.badRequest().body(result);
        }
        return ResponseEntity.status(HttpStatus.CREATED).body(result);
    }

    @GetMapping("/certificates/verify/{code}")
    public ResponseEntity<Map<String, Object>> verifyCertificate(@PathVariable String code) {
        return certificateService.getCertificateByCode(code)
                .map(cert -> ResponseEntity.ok(Map.<String, Object>of(
                        "ok", true,
                        "valid", "verified".equalsIgnoreCase(cert.getVerificationStatus()),
                        "certificate", cert
                )))
                .orElseGet(() -> ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of(
                        "ok", false,
                        "valid", false,
                        "message", "Certificate code \"" + code + "\" not found."
                )));
    }

    @GetMapping(value = "/certificates/{code}/pdf", produces = MediaType.APPLICATION_PDF_VALUE)
    public ResponseEntity<byte[]> downloadCertificatePdf(@PathVariable String code) {
        var optCert = certificateService.getCertificateByCode(code);
        var optPdf = certificateService.generateCertificatePdf(code);
        if (optCert.isEmpty() || optPdf.isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        String safeFileName = optCert.get().getCertificateCode().replaceAll("[^a-zA-Z0-9._-]", "_") + ".pdf";
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + safeFileName + "\"")
                .contentType(MediaType.APPLICATION_PDF)
                .body(optPdf.get());
    }
}
