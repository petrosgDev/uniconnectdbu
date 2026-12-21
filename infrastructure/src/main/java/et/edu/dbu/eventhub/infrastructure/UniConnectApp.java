package et.edu.dbu.eventhub.infrastructure;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

/**
 * Spring Boot composition root for UniConnect DBU, wiring domain, application,
 * infrastructure adapters, and the UI-only presentation bundle.
 */
@SpringBootApplication(scanBasePackages = "et.edu.dbu.eventhub")
public class UniConnectApp {

    public static void main(String[] args) {
        SpringApplication.run(UniConnectApp.class, args);
    }
}
