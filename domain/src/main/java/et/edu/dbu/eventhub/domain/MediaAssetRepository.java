package et.edu.dbu.eventhub.domain;

import java.util.List;
import java.util.Optional;

public interface MediaAssetRepository {
    List<MediaAsset> findAll();
    Optional<MediaAsset> findByFileNameIgnoreCase(String fileName);
    boolean existsByFileNameIgnoreCase(String fileName);
    MediaAsset save(MediaAsset asset);
    long count();
}
