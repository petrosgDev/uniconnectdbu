package et.edu.dbu.eventhub.application.controllers;

import et.edu.dbu.eventhub.application.MediaService;
import et.edu.dbu.eventhub.domain.MediaAsset;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

import java.net.URI;
import java.util.List;
import java.util.Map;
import java.util.concurrent.TimeUnit;

@RestController
public class MediaController {

    private final MediaService mediaService;

    public MediaController(MediaService mediaService) {
        this.mediaService = mediaService;
    }

    @GetMapping("/api/media")
    public List<Map<String, String>> listMedia() {
        return mediaService.listMediaEntries();
    }

    @GetMapping({"/images/{fileName}", "/api/media/{fileName}"})
    public ResponseEntity<byte[]> getMedia(@PathVariable String fileName) {
        return mediaService.getByFileName(fileName)
                .map(this::toMediaResponse)
                .orElseGet(() -> ResponseEntity.notFound().build());
    }

    private ResponseEntity<byte[]> toMediaResponse(MediaAsset asset) {
        if (asset.getExternalUrl() != null && !asset.getExternalUrl().isBlank()) {
            return ResponseEntity.status(HttpStatus.FOUND)
                    .header(HttpHeaders.LOCATION, URI.create(asset.getExternalUrl()).toString())
                    .cacheControl(CacheControl.maxAge(1, TimeUnit.DAYS).cachePublic())
                    .build();
        }
        if (asset.getData() != null && asset.getData().length > 0) {
            return ResponseEntity.ok()
                    .contentType(MediaType.parseMediaType(asset.getContentType()))
                    .cacheControl(CacheControl.maxAge(1, TimeUnit.DAYS).cachePublic())
                    .body(asset.getData());
        }
        return ResponseEntity.notFound().build();
    }
}
