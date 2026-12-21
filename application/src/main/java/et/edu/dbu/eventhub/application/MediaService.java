package et.edu.dbu.eventhub.application;

import et.edu.dbu.eventhub.domain.MediaAsset;
import et.edu.dbu.eventhub.domain.MediaAssetRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;
import java.util.Optional;

/**
 * Application service for serving stored image and media assets backed by UploadThing and the database.
 */
@Service
public class MediaService {

    private final MediaAssetRepository mediaRepository;

    public MediaService(MediaAssetRepository mediaRepository) {
        this.mediaRepository = mediaRepository;
    }

    public Optional<MediaAsset> getByFileName(String fileName) {
        if (fileName == null || fileName.isBlank()) {
            return Optional.empty();
        }
        return mediaRepository.findByFileNameIgnoreCase(fileName.trim());
    }

    public List<Map<String, String>> listMediaEntries() {
        return mediaRepository.findAll().stream()
                .sorted((a, b) -> a.getFileName().compareToIgnoreCase(b.getFileName()))
                .map(asset -> Map.of(
                        "fileName", asset.getFileName(),
                        "url", asset.getExternalUrl() != null && !asset.getExternalUrl().isBlank()
                                ? asset.getExternalUrl()
                                : "/images/" + asset.getFileName()
                ))
                .toList();
    }

    @Transactional
    public void recordUploadedImage(String fileName, String contentType, String externalUrl) {
        if (fileName == null || fileName.isBlank() || externalUrl == null || externalUrl.isBlank()) {
            return;
        }
        String cleanName = fileName.trim();
        MediaAsset asset = mediaRepository.findByFileNameIgnoreCase(cleanName).orElseGet(() -> {
            MediaAsset created = new MediaAsset();
            created.setId(cleanName);
            created.setFileName(cleanName);
            return created;
        });
        asset.setContentType(contentType != null && !contentType.isBlank() ? contentType : "image/jpeg");
        asset.setExternalUrl(externalUrl);
        mediaRepository.save(asset);
    }
}
