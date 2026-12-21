package et.edu.dbu.eventhub.infrastructure.storage;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import et.edu.dbu.eventhub.application.port.out.FileStoragePort;
import et.edu.dbu.eventhub.domain.exception.ExternalGatewayException;
import et.edu.dbu.eventhub.domain.exception.ServiceUnavailableException;
import et.edu.dbu.eventhub.domain.exception.ValidationException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Base64;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/**
 * Uploads event cover images and supporting documents to UploadThing using the v7 prepareUpload + ingest PUT flow.
 */
@Component
public class UploadThingStorageAdapter implements FileStoragePort {

    private static final String PREPARE_UPLOAD_URL = "https://api.uploadthing.com/v7/prepareUpload";
    private static final Set<String> ALLOWED_IMAGE_TYPES = Set.of(
            "image/jpeg",
            "image/jpg",
            "image/png",
            "image/webp",
            "image/gif"
    );
    private static final Set<String> ALLOWED_FILE_TYPES = Set.of(
            "image/jpeg",
            "image/jpg",
            "image/png",
            "image/webp",
            "image/gif",
            "application/pdf",
            "application/msword",
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            "text/plain",
            "text/csv"
    );
    private static final long MAX_BYTES = 10L * 1024L * 1024L;

    private final ObjectMapper objectMapper;
    private final HttpClient httpClient;
    private final String uploadThingToken;

    public UploadThingStorageAdapter(
            ObjectMapper objectMapper,
            @Value("${uploadthing.token:}") String uploadThingToken) {
        this.objectMapper = objectMapper;
        this.uploadThingToken = uploadThingToken == null ? "" : uploadThingToken.trim();
        this.httpClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(15))
                .build();
    }

    @Override
    public boolean isConfigured() {
        return !uploadThingToken.isBlank();
    }

    @Override
    public Map<String, Object> uploadImage(String originalFilename, String contentType, long size, byte[] bytes) {
        return uploadToUploadThing(
                originalFilename,
                contentType,
                size,
                bytes,
                ALLOWED_IMAGE_TYPES,
                "event-cover.jpg",
                "Only JPG, PNG, WebP, or GIF images are supported."
        );
    }

    @Override
    public Map<String, Object> uploadFile(String originalFilename, String contentType, long size, byte[] bytes) {
        return uploadToUploadThing(
                originalFilename,
                contentType,
                size,
                bytes,
                ALLOWED_FILE_TYPES,
                "supporting-evidence.pdf",
                "Supported files: PDF, DOC, DOCX, TXT, CSV, JPG, PNG, WebP, or GIF."
        );
    }

    private Map<String, Object> uploadToUploadThing(
            String originalFilename,
            String rawType,
            long size,
            byte[] bytes,
            Set<String> allowedTypes,
            String fallbackName,
            String unsupportedTypeMsg) {
        if (!isConfigured()) {
            throw new ServiceUnavailableException("UPLOADTHING_TOKEN is not configured on the server.");
        }
        if (bytes == null || bytes.length == 0) {
            throw new ValidationException("Please select a file to upload.");
        }
        if (size > MAX_BYTES || bytes.length > MAX_BYTES) {
            throw new ValidationException("File size must be 10 MB or less.");
        }

        String contentType = (rawType == null || rawType.isBlank()) ? "application/octet-stream" : rawType.toLowerCase();
        if (!allowedTypes.contains(contentType)) {
            throw new ValidationException(unsupportedTypeMsg);
        }

        String safeName = (originalFilename == null || originalFilename.isBlank())
                ? fallbackName
                : originalFilename.replaceAll("[^a-zA-Z0-9._-]", "_");

        try {
            String apiKey = extractApiKey(uploadThingToken);

            String prepareBody = objectMapper.writeValueAsString(Map.of(
                    "fileName", safeName,
                    "fileSize", bytes.length,
                    "fileType", contentType,
                    "acl", "public-read"
            ));

            HttpRequest prepareReq = HttpRequest.newBuilder()
                    .uri(URI.create(PREPARE_UPLOAD_URL))
                    .timeout(Duration.ofSeconds(20))
                    .header("Content-Type", "application/json")
                    .header("X-Uploadthing-Api-Key", apiKey)
                    .header("User-Agent", "EventHubDBU/1.0")
                    .POST(HttpRequest.BodyPublishers.ofString(prepareBody, StandardCharsets.UTF_8))
                    .build();

            HttpResponse<String> prepareResp = httpClient.send(prepareReq, HttpResponse.BodyHandlers.ofString());
            if (prepareResp.statusCode() < 200 || prepareResp.statusCode() >= 300) {
                throw new IOException("UploadThing prepareUpload failed (" + prepareResp.statusCode() + "): " + prepareResp.body());
            }

            JsonNode prepJson = objectMapper.readTree(prepareResp.body());
            String ingestUrl = prepJson.path("url").asText("");
            String fileKey = prepJson.path("key").asText("");
            if (ingestUrl.isBlank()) {
                throw new IOException("UploadThing prepareUpload did not return an ingest URL.");
            }

            String boundary = "----EventHubBoundary" + UUID.randomUUID().toString().replace("-", "");
            byte[] multipartBody = buildMultipartBody(boundary, safeName, contentType, bytes);

            HttpRequest putReq = HttpRequest.newBuilder()
                    .uri(URI.create(ingestUrl))
                    .timeout(Duration.ofSeconds(60))
                    .header("Content-Type", "multipart/form-data; boundary=" + boundary)
                    .header("User-Agent", "EventHubDBU/1.0")
                    .PUT(HttpRequest.BodyPublishers.ofByteArray(multipartBody))
                    .build();

            HttpResponse<String> putResp = httpClient.send(putReq, HttpResponse.BodyHandlers.ofString());
            if (putResp.statusCode() < 200 || putResp.statusCode() >= 300) {
                throw new IOException("UploadThing file transfer failed (" + putResp.statusCode() + "): " + putResp.body());
            }

            JsonNode putJson = objectMapper.readTree(putResp.body());
            String ufsUrl = putJson.path("ufsUrl").asText("");
            String legacyUrl = putJson.path("url").asText("");
            String finalUrl = !ufsUrl.isBlank() ? ufsUrl : legacyUrl;
            if (finalUrl.isBlank()) {
                throw new IOException("UploadThing did not return a public file URL.");
            }

            return Map.of(
                    "ok", true,
                    "url", finalUrl,
                    "legacyUrl", legacyUrl,
                    "key", fileKey,
                    "fileName", safeName
            );
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new ExternalGatewayException("Upload interrupted: " + e.getMessage(), e);
        } catch (IOException e) {
            throw new ExternalGatewayException("Upload failed: " + e.getMessage(), e);
        }
    }

    private String extractApiKey(String token) throws IOException {
        if (token.startsWith("sk_")) {
            return token;
        }
        byte[] decoded = Base64.getDecoder().decode(token);
        JsonNode node = objectMapper.readTree(decoded);
        String apiKey = node.path("apiKey").asText("");
        if (apiKey.isBlank()) {
            throw new ServiceUnavailableException("UPLOADTHING_TOKEN does not contain an apiKey.");
        }
        return apiKey;
    }

    private byte[] buildMultipartBody(String boundary, String fileName, String contentType, byte[] fileBytes) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        String header = "--" + boundary + "\r\n"
                + "Content-Disposition: form-data; name=\"file\"; filename=\"" + fileName + "\"\r\n"
                + "Content-Type: " + contentType + "\r\n\r\n";
        out.write(header.getBytes(StandardCharsets.UTF_8));
        out.write(fileBytes);
        out.write(("\r\n--" + boundary + "--\r\n").getBytes(StandardCharsets.UTF_8));
        return out.toByteArray();
    }
}
