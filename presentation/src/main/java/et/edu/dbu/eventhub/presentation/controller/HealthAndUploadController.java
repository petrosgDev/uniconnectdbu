package et.edu.dbu.eventhub.presentation.controller;

import et.edu.dbu.eventhub.application.port.out.FileStoragePort;
import et.edu.dbu.eventhub.application.service.AuthUseCaseService;
import et.edu.dbu.eventhub.domain.exception.ValidationException;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.Map;

@RestController
@RequestMapping("/api")
public class HealthAndUploadController {

    private final FileStoragePort fileStoragePort;
    private final AuthUseCaseService authUseCaseService;

    public HealthAndUploadController(
            FileStoragePort fileStoragePort,
            AuthUseCaseService authUseCaseService) {
        this.fileStoragePort = fileStoragePort;
        this.authUseCaseService = authUseCaseService;
    }

    @GetMapping("/health")
    public Map<String, Object> health() {
        return Map.of(
                "ok", true,
                "service", "eventhub-dbu",
                "uploadThingConfigured", fileStoragePort.isConfigured(),
                "clerkConfigured", authUseCaseService.isIdentityAuthConfigured()
        );
    }

    @PostMapping(value = "/uploads/image", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<Map<String, Object>> uploadImage(@RequestParam("file") MultipartFile file) {
        return ResponseEntity.ok(fileStoragePort.uploadImage(
                file.getOriginalFilename(),
                file.getContentType(),
                file.getSize(),
                readBytes(file)
        ));
    }

    @PostMapping(value = "/uploads/file", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<Map<String, Object>> uploadFile(@RequestParam("file") MultipartFile file) {
        return ResponseEntity.ok(fileStoragePort.uploadFile(
                file.getOriginalFilename(),
                file.getContentType(),
                file.getSize(),
                readBytes(file)
        ));
    }

    private byte[] readBytes(MultipartFile file) {
        try {
            return file.getBytes();
        } catch (IOException e) {
            throw new ValidationException("Could not read uploaded file bytes.");
        }
    }
}
