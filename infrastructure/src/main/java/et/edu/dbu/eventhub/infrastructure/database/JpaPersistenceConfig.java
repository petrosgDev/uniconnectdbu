package et.edu.dbu.eventhub.infrastructure.database;

import org.springframework.boot.autoconfigure.domain.EntityScan;
import org.springframework.context.annotation.Configuration;
import org.springframework.data.jpa.repository.config.EnableJpaRepositories;

/**
 * Configures JPA entity scanning on domain models and Spring Data JPA repositories
 * inside the infrastructure persistence package.
 */
@Configuration
@EntityScan(basePackages = "et.edu.dbu.eventhub.domain")
@EnableJpaRepositories(basePackages = "et.edu.dbu.eventhub.infrastructure.database")
public class JpaPersistenceConfig {
}
