package et.edu.dbu.eventhub.infrastructure.database;

import et.edu.dbu.eventhub.domain.MediaAsset;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface SpringDataMediaAssetRepository extends JpaRepository<MediaAsset, String> {
    Optional<MediaAsset> findByFileNameIgnoreCase(String fileName);
    boolean existsByFileNameIgnoreCase(String fileName);
}
