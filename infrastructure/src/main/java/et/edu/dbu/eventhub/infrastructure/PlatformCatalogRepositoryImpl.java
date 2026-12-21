package et.edu.dbu.eventhub.infrastructure;

import et.edu.dbu.eventhub.domain.PlatformCatalog;
import et.edu.dbu.eventhub.domain.PlatformCatalogRepository;
import et.edu.dbu.eventhub.infrastructure.database.SpringDataPlatformCatalogRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public class PlatformCatalogRepositoryImpl implements PlatformCatalogRepository {

    private final SpringDataPlatformCatalogRepository jpaRepository;

    public PlatformCatalogRepositoryImpl(SpringDataPlatformCatalogRepository jpaRepository) {
        this.jpaRepository = jpaRepository;
    }

    @Override
    public List<PlatformCatalog> findAll() {
        return jpaRepository.findAll();
    }

    @Override
    public List<PlatformCatalog> findByCategory(String category) {
        return jpaRepository.findByCategory(category);
    }

    @Override
    public Optional<PlatformCatalog> findById(String catalogKey) {
        return jpaRepository.findById(catalogKey);
    }

    @Override
    public boolean existsById(String catalogKey) {
        return jpaRepository.existsById(catalogKey);
    }

    @Override
    public PlatformCatalog save(PlatformCatalog entry) {
        return jpaRepository.save(entry);
    }

    @Override
    public long count() {
        return jpaRepository.count();
    }
}
