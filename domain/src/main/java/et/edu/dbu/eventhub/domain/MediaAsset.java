package et.edu.dbu.eventhub.domain;

import jakarta.persistence.*;

@Entity
@Table(name = "media_assets")
public class MediaAsset {

    @Id
    private String id;

    @Column(nullable = false, unique = true)
    private String fileName;

    @Column(nullable = false)
    private String contentType;

    @Column(length = 1000)
    private String externalUrl;

    @Lob
    @Column(columnDefinition = "LONGBLOB")
    private byte[] data;

    public MediaAsset() {}

    public MediaAsset(String id, String fileName, String contentType, byte[] data) {
        this.id = id;
        this.fileName = fileName;
        this.contentType = contentType;
        this.data = data;
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getFileName() { return fileName; }
    public void setFileName(String fileName) { this.fileName = fileName; }

    public String getContentType() { return contentType; }
    public void setContentType(String contentType) { this.contentType = contentType; }

    public String getExternalUrl() { return externalUrl; }
    public void setExternalUrl(String externalUrl) { this.externalUrl = externalUrl; }

    public byte[] getData() { return data; }
    public void setData(byte[] data) { this.data = data; }
}
