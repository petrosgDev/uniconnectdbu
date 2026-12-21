package et.edu.dbu.eventhub.application.controllers;

import et.edu.dbu.eventhub.application.AuthService;
import et.edu.dbu.eventhub.application.FileStoragePort;
import et.edu.dbu.eventhub.application.MediaService;
import et.edu.dbu.eventhub.domain.ValidationException;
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
    private final AuthService authService;
    private final MediaService mediaService;

    public HealthAndUploadController(
            FileStoragePort fileStoragePort,
            AuthService authService,
            MediaService mediaService) {
        this.fileStoragePort = fileStoragePort;
        this.authService = authService;
        this.mediaService = mediaService;
    }

    @GetMapping("/health")
    public Map<String, Object> health() {
        return Map.of(
                "ok", true,
                "service", "eventhub-dbu",
                "uploadThingConfigured", fileStoragePort.isConfigured(),
                "clerkConfigured", authService.isIdentityAuthConfigured()
        );
    }

    @PostMapping(value = "/uploads/image", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<Map<String, Object>> uploadImage(@RequestParam("file") MultipartFile file) {
        Map<String, Object> result = fileStoragePort.uploadImage(
                file.getOriginalFilename(),
                file.getContentType(),
                file.getSize(),
                readBytes(file)
        );
        mediaService.recordUploadedImage(
                String.valueOf(result.getOrDefault("fileName", file.getOriginalFilename())),
                file.getContentType(),
                String.valueOf(result.getOrDefault("url", ""))
        );
        return ResponseEntity.ok(result);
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
