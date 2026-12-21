package et.edu.dbu.eventhub.infrastructure.database;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.env.EnvironmentPostProcessor;
import org.springframework.core.env.ConfigurableEnvironment;
import org.springframework.core.env.MapPropertySource;

import java.io.IOException;
import java.net.URI;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Loads local .env overrides (for development) and translates PostgreSQL or MySQL
 * DATABASE_URL / SPRING_DATASOURCE_* settings into Spring Boot JDBC properties
 * before DataSource initialization.
 */
public class NeonEnvironmentPostProcessor implements EnvironmentPostProcessor {

    private static final String DEFAULT_MYSQL_QUERY =
            "useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=UTC";

    @Override
    public void postProcessEnvironment(ConfigurableEnvironment environment, SpringApplication application) {
        Map<String, Object> props = new HashMap<>();
        Map<String, String> dotenv = loadDotEnv();

        putIfPresent(props, "uploadthing.token", firstNonBlank(
                environment.getProperty("UPLOADTHING_TOKEN"),
                dotenv.get("UPLOADTHING_TOKEN")
        ));
        putIfPresent(props, "clerk.publishable-key", firstNonBlank(
                environment.getProperty("CLERK_PUBLISHABLE_KEY"),
                environment.getProperty("NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY"),
                dotenv.get("CLERK_PUBLISHABLE_KEY"),
                dotenv.get("NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY")
        ));
        putIfPresent(props, "clerk.secret-key", firstNonBlank(
                environment.getProperty("CLERK_SECRET_KEY"),
                dotenv.get("CLERK_SECRET_KEY")
        ));

        String databaseUrl = firstNonBlank(
                environment.getProperty("DATABASE_URL"),
                dotenv.get("DATABASE_URL")
        );

        if (databaseUrl != null) {
            applyDatabaseUrl(databaseUrl, props);
        } else {
            applySpringDatasourceOverrides(environment, dotenv, props);
        }

        if (!props.isEmpty()) {
            environment.getPropertySources().addFirst(new MapPropertySource("neonAndEnvOverrides", props));
        }
    }

    private void applySpringDatasourceOverrides(
            ConfigurableEnvironment environment,
            Map<String, String> dotenv,
            Map<String, Object> props) {
        String url = firstNonBlank(
                environment.getProperty("SPRING_DATASOURCE_URL"),
                dotenv.get("SPRING_DATASOURCE_URL")
        );
        if (url == null) {
            return;
        }
        props.put("spring.datasource.url", url);
        putIfPresent(props, "spring.datasource.username", firstNonBlank(
                environment.getProperty("SPRING_DATASOURCE_USERNAME"),
                dotenv.get("SPRING_DATASOURCE_USERNAME")
        ));
        putIfPresent(props, "spring.datasource.password", firstNonBlank(
                environment.getProperty("SPRING_DATASOURCE_PASSWORD"),
                dotenv.get("SPRING_DATASOURCE_PASSWORD")
        ));
        String driver = firstNonBlank(
                environment.getProperty("SPRING_DATASOURCE_DRIVER"),
                dotenv.get("SPRING_DATASOURCE_DRIVER")
        );
        if (driver != null) {
            props.put("spring.datasource.driver-class-name", driver);
        } else if (url.startsWith("jdbc:mysql://")) {
            props.put("spring.datasource.driver-class-name", "com.mysql.cj.jdbc.Driver");
            props.put("spring.jpa.database-platform", "org.hibernate.dialect.MySQLDialect");
        } else if (url.startsWith("jdbc:postgresql://")) {
            props.put("spring.datasource.driver-class-name", "org.postgresql.Driver");
            props.put("spring.jpa.database-platform", "org.hibernate.dialect.PostgreSQLDialect");
        }
        props.put("spring.h2.console.enabled", "false");
    }

    private void applyDatabaseUrl(String rawUrl, Map<String, Object> props) {
        String normalized = rawUrl.trim();
        if (normalized.startsWith("jdbc:postgresql://")) {
            props.put("spring.datasource.url", normalized);
            props.put("spring.datasource.driver-class-name", "org.postgresql.Driver");
            props.put("spring.h2.console.enabled", "false");
            return;
        }
        if (normalized.startsWith("jdbc:mysql://")) {
            props.put("spring.datasource.url", normalized);
            props.put("spring.datasource.driver-class-name", "com.mysql.cj.jdbc.Driver");
            props.put("spring.jpa.database-platform", "org.hibernate.dialect.MySQLDialect");
            props.put("spring.h2.console.enabled", "false");
            return;
        }
        if (normalized.startsWith("postgres://")) {
            normalized = "postgresql://" + normalized.substring("postgres://".length());
        }
        if (normalized.startsWith("postgresql://")) {
            applyParsedUri(
                    normalized,
                    "jdbc:postgresql://",
                    "/neondb",
                    sanitizePgJdbcQuery(URI.create(normalized).getRawQuery()),
                    "org.postgresql.Driver",
                    "org.hibernate.dialect.PostgreSQLDialect",
                    props
            );
            return;
        }
        if (normalized.startsWith("mysql://")) {
            String rawQuery = URI.create(normalized).getRawQuery();
            String query = (rawQuery != null && !rawQuery.isBlank()) ? rawQuery : DEFAULT_MYSQL_QUERY;
            applyParsedUri(
                    normalized,
                    "jdbc:mysql://",
                    "/uniconnect_dbu",
                    query,
                    "com.mysql.cj.jdbc.Driver",
                    "org.hibernate.dialect.MySQLDialect",
                    props
            );
        }
    }

    private void applyParsedUri(
            String normalizedUri,
            String jdbcPrefix,
            String defaultPath,
            String query,
            String driverClassName,
            String dialect,
            Map<String, Object> props) {
        URI uri = URI.create(normalizedUri);
        String userInfo = uri.getRawUserInfo();
        String username = "";
        String password = "";
        if (userInfo != null && !userInfo.isEmpty()) {
            int colon = userInfo.indexOf(':');
            if (colon >= 0) {
                username = urlDecode(userInfo.substring(0, colon));
                password = urlDecode(userInfo.substring(colon + 1));
            } else {
                username = urlDecode(userInfo);
            }
        }

        String host = uri.getHost();
        int port = uri.getPort();
        String path = uri.getRawPath();

        StringBuilder jdbc = new StringBuilder(jdbcPrefix).append(host);
        if (port > 0) {
            jdbc.append(':').append(port);
        }
        jdbc.append(path != null && !path.isBlank() ? path : defaultPath);
        if (query != null && !query.isBlank()) {
            jdbc.append('?').append(query);
        }

        props.put("spring.datasource.url", jdbc.toString());
        props.put("spring.datasource.username", username);
        props.put("spring.datasource.password", password);
        props.put("spring.datasource.driver-class-name", driverClassName);
        props.put("spring.jpa.database-platform", dialect);
        props.put("spring.h2.console.enabled", "false");
    }

    private String sanitizePgJdbcQuery(String rawQuery) {
        if (rawQuery == null || rawQuery.isBlank()) {
            return "sslmode=require";
        }
        String[] parts = rawQuery.split("&");
        StringBuilder out = new StringBuilder();
        for (String part : parts) {
            if (part.isBlank() || part.startsWith("channel_binding=")) {
                continue;
            }
            if (out.length() > 0) out.append('&');
            out.append(part);
        }
        if (!out.toString().contains("sslmode=")) {
            if (out.length() > 0) out.append('&');
            out.append("sslmode=require");
        }
        return out.toString();
    }

    private Map<String, String> loadDotEnv() {
        Map<String, String> result = new HashMap<>();
        List<Path> candidates = List.of(Path.of(".env"), Path.of("..", ".env"));
        for (Path candidate : candidates) {
            if (Files.isRegularFile(candidate)) {
                try {
                    for (String rawLine : Files.readAllLines(candidate, StandardCharsets.UTF_8)) {
                        String line = rawLine.trim();
                        if (line.isEmpty() || line.startsWith("#")) continue;
                        int eq = line.indexOf('=');
                        if (eq <= 0) continue;
                        String key = line.substring(0, eq).trim();
                        String val = stripQuotes(line.substring(eq + 1).trim());
                        if (!val.isBlank()) {
                            result.put(key, val);
                        }
                    }
                    break;
                } catch (IOException ignored) {
                }
            }
        }
        return result;
    }

    private void putIfPresent(Map<String, Object> props, String key, String value) {
        if (value != null) {
            props.put(key, value);
        }
    }

    private String stripQuotes(String value) {
        if (value.length() >= 2) {
            char first = value.charAt(0);
            char last = value.charAt(value.length() - 1);
            if ((first == '"' && last == '"') || (first == '\'' && last == '\'')) {
                return value.substring(1, value.length() - 1);
            }
        }
        return value;
    }

    private String urlDecode(String value) {
        return URLDecoder.decode(value, StandardCharsets.UTF_8);
    }

    private String firstNonBlank(String... values) {
        for (String v : values) {
            if (v != null && !v.isBlank()) {
                return v.trim();
            }
        }
        return null;
    }
}
