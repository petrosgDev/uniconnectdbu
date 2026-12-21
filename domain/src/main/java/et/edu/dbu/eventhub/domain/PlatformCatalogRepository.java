package et.edu.dbu.eventhub.domain;

import java.util.List;
import java.util.Optional;

public interface PlatformCatalogRepository {
    List<PlatformCatalog> findAll();
    List<PlatformCatalog> findByCategory(String category);
    Optional<PlatformCatalog> findById(String catalogKey);
    boolean existsById(String catalogKey);
    PlatformCatalog save(PlatformCatalog entry);
    long count();
}
