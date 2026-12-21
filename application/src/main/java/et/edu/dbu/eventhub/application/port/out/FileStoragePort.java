package et.edu.dbu.eventhub.application.port.out;

import java.util.Map;

/**
 * Outbound port for uploading images and supporting documents to external object storage.
 */
public interface FileStoragePort {
    boolean isConfigured();
    Map<String, Object> uploadImage(String originalFilename, String contentType, long size, byte[] bytes);
    Map<String, Object> uploadFile(String originalFilename, String contentType, long size, byte[] bytes);
}
