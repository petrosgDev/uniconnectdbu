package et.edu.dbu.eventhub.presentation;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

/**
 * Spring Boot entry point for UniConnect DBU Clean Architecture application.
 */
@SpringBootApplication(scanBasePackages = "et.edu.dbu.eventhub")
public class UniConnectApplication {

    public static void main(String[] args) {
        SpringApplication.run(UniConnectApplication.class, args);
    }
}
