package et.edu.dbu.eventhub.config;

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
 * Loads local .env overrides (for development) and translates standard PostgreSQL
 * DATABASE_URL strings (e.g. Neon postgresql://user:pass@host/db?sslmode=require)
 * into Spring Boot JDBC properties before DataSource initialization.
 */
public class NeonEnvironmentPostProcessor implements EnvironmentPostProcessor {

    @Override
    public void postProcessEnvironment(ConfigurableEnvironment environment, SpringApplication application) {
        Map<String, Object> props = new HashMap<>();
        Map<String, String> dotenv = loadDotEnv();

        String uploadThingToken = firstNonBlank(
                environment.getProperty("UPLOADTHING_TOKEN"),
                dotenv.get("UPLOADTHING_TOKEN")
        );
        if (uploadThingToken != null) {
            props.put("uploadthing.token", uploadThingToken);
        }

        String clerkPublishableKey = firstNonBlank(
                environment.getProperty("CLERK_PUBLISHABLE_KEY"),
                environment.getProperty("NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY"),
                dotenv.get("CLERK_PUBLISHABLE_KEY"),
                dotenv.get("NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY")
        );
        if (clerkPublishableKey != null) {
            props.put("clerk.publishable-key", clerkPublishableKey);
        }

        String clerkSecretKey = firstNonBlank(
                environment.getProperty("CLERK_SECRET_KEY"),
                dotenv.get("CLERK_SECRET_KEY")
        );
        if (clerkSecretKey != null) {
            props.put("clerk.secret-key", clerkSecretKey);
        }

        String databaseUrl = firstNonBlank(
                environment.getProperty("DATABASE_URL"),
                dotenv.get("DATABASE_URL")
        );

        if (databaseUrl != null) {
            applyDatabaseUrl(databaseUrl, props);
        }

        if (!props.isEmpty()) {
            environment.getPropertySources().addFirst(new MapPropertySource("neonAndEnvOverrides", props));
        }
    }

    private void applyDatabaseUrl(String rawUrl, Map<String, Object> props) {
        String normalized = rawUrl.trim();
        if (normalized.startsWith("jdbc:postgresql://")) {
            props.put("spring.datasource.url", normalized);
            props.put("spring.datasource.driver-class-name", "org.postgresql.Driver");
            return;
        }
        if (normalized.startsWith("postgres://")) {
            normalized = "postgresql://" + normalized.substring("postgres://".length());
        }
        if (!normalized.startsWith("postgresql://")) {
            return;
        }

        URI uri = URI.create(normalized);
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
        String query = sanitizePgJdbcQuery(uri.getRawQuery());

        StringBuilder jdbc = new StringBuilder("jdbc:postgresql://").append(host);
        if (port > 0) {
            jdbc.append(':').append(port);
        }
        jdbc.append(path != null ? path : "/neondb");
        if (query != null && !query.isBlank()) {
            jdbc.append('?').append(query);
        } else {
            jdbc.append("?sslmode=require");
        }

        props.put("spring.datasource.url", jdbc.toString());
        props.put("spring.datasource.username", username);
        props.put("spring.datasource.password", password);
        props.put("spring.datasource.driver-class-name", "org.postgresql.Driver");
        props.put("spring.jpa.database-platform", "org.hibernate.dialect.PostgreSQLDialect");
        props.put("spring.h2.console.enabled", "false");
    }

    private String sanitizePgJdbcQuery(String rawQuery) {
        if (rawQuery == null || rawQuery.isBlank()) {
            return "sslmode=require";
        }
        // libpq uses channel_binding=require, whereas pgjdbc uses sslmode=require and ignores/rejects snake_case channel_binding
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
                        result.putIfAbsent(key, val);
                    }
                    break;
                } catch (IOException ignored) {
                }
            }
        }
        return result;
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

