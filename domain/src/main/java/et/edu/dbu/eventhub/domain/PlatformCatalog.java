package et.edu.dbu.eventhub.domain;

import jakarta.persistence.*;

@Entity
@Table(name = "platform_catalogs")
public class PlatformCatalog {

    @Id
    private String catalogKey;

    @Column(nullable = false)
    private String category = "catalog";

    @Lob
    @Column(nullable = false, columnDefinition = "LONGTEXT")
    private String payloadJson;

    public PlatformCatalog() {}

    public PlatformCatalog(String catalogKey, String category, String payloadJson) {
        this.catalogKey = catalogKey;
        this.category = category;
        this.payloadJson = payloadJson;
    }

    public String getCatalogKey() { return catalogKey; }
    public void setCatalogKey(String catalogKey) { this.catalogKey = catalogKey; }

    public String getCategory() { return category; }
    public void setCategory(String category) { this.category = category; }

    public String getPayloadJson() { return payloadJson; }
    public void setPayloadJson(String payloadJson) { this.payloadJson = payloadJson; }
}
