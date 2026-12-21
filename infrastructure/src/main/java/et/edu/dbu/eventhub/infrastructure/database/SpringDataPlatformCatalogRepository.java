package et.edu.dbu.eventhub.infrastructure.database;

import et.edu.dbu.eventhub.domain.PlatformCatalog;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface SpringDataPlatformCatalogRepository extends JpaRepository<PlatformCatalog, String> {
    List<PlatformCatalog> findByCategory(String category);
}
