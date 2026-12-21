package et.edu.dbu.eventhub.infrastructure;

import et.edu.dbu.eventhub.domain.MediaAsset;
import et.edu.dbu.eventhub.domain.MediaAssetRepository;
import et.edu.dbu.eventhub.infrastructure.database.SpringDataMediaAssetRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public class MediaAssetRepositoryImpl implements MediaAssetRepository {

    private final SpringDataMediaAssetRepository jpaRepository;

    public MediaAssetRepositoryImpl(SpringDataMediaAssetRepository jpaRepository) {
        this.jpaRepository = jpaRepository;
    }

    @Override
    public List<MediaAsset> findAll() {
        return jpaRepository.findAll();
    }

    @Override
    public Optional<MediaAsset> findByFileNameIgnoreCase(String fileName) {
        return jpaRepository.findByFileNameIgnoreCase(fileName);
    }

    @Override
    public boolean existsByFileNameIgnoreCase(String fileName) {
        return jpaRepository.existsByFileNameIgnoreCase(fileName);
    }

    @Override
    public MediaAsset save(MediaAsset asset) {
        return jpaRepository.save(asset);
    }

    @Override
    public long count() {
        return jpaRepository.count();
    }
}
