package et.edu.dbu.eventhub.domain;

import jakarta.persistence.*;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "campus_events")
public class CampusEvent {

    @Id
    private String id;

    @Column(nullable = false)
    private String title;

    @Column(nullable = false)
    private String category;

    @Column(length = 1000, nullable = false)
    private String description;

    @Column(length = 4000)
    private String longDescription;

    @Column(nullable = false)
    private String date;

    @Column(nullable = false)
    private String time;

    @Column(nullable = false)
    private String location;

    @Column(nullable = false)
    private String venueZone;

    private String campus = "Main Campus";

    @Column(nullable = false)
    private String organizer;

    private String organizerEmail;
    private String organizerDepartment;

    private int capacity;
    private int registeredCount;
    private int attendedCount;
    private int priceEtb;
    private String image;

    @Column(nullable = false)
    private String status = "approved";

    private String createdAt;
    private boolean isSampleData;
    private String targetAudience = "All DBU Students";
    private String requiredResources;
    private String registrationDeadline;
    private boolean certificateAvailable = true;
    private String reviewNote;
    private String vendorSubtype = "club";
    private String approvalMethod = "upload_document";
    private String evidenceFileName;

    @Column(length = 1000)
    private String evidenceFileUrl;

    @Column(length = 1000)
    private String approvalMessage;

    @ElementCollection(fetch = FetchType.EAGER)
    @CollectionTable(name = "event_highlights", joinColumns = @JoinColumn(name = "event_id"))
    @Column(name = "highlight")
    private List<String> highlights = new ArrayList<>();

    public CampusEvent() {}

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }

    public String getCategory() { return category; }
    public void setCategory(String category) { this.category = category; }

    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }

    public String getLongDescription() { return longDescription; }
    public void setLongDescription(String longDescription) { this.longDescription = longDescription; }

    public String getDate() { return date; }
    public void setDate(String date) { this.date = date; }

    public String getTime() { return time; }
    public void setTime(String time) { this.time = time; }

    public String getLocation() { return location; }
    public void setLocation(String location) { this.location = location; }

    public String getVenueZone() { return venueZone; }
    public void setVenueZone(String venueZone) { this.venueZone = venueZone; }

    public String getCampus() { return campus; }
    public void setCampus(String campus) { this.campus = campus; }

    public String getOrganizer() { return organizer; }
    public void setOrganizer(String organizer) { this.organizer = organizer; }

    public String getOrganizerEmail() { return organizerEmail; }
    public void setOrganizerEmail(String organizerEmail) { this.organizerEmail = organizerEmail; }

    public String getOrganizerDepartment() { return organizerDepartment; }
    public void setOrganizerDepartment(String organizerDepartment) { this.organizerDepartment = organizerDepartment; }

    public int getCapacity() { return capacity; }
    public void setCapacity(int capacity) { this.capacity = capacity; }

    public int getRegisteredCount() { return registeredCount; }
    public void setRegisteredCount(int registeredCount) { this.registeredCount = registeredCount; }

    public int getAttendedCount() { return attendedCount; }
    public void setAttendedCount(int attendedCount) { this.attendedCount = attendedCount; }

    public int getPriceEtb() { return priceEtb; }
    public void setPriceEtb(int priceEtb) { this.priceEtb = priceEtb; }

    public String getImage() { return image; }
    public void setImage(String image) { this.image = image; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public String getCreatedAt() { return createdAt; }
    public void setCreatedAt(String createdAt) { this.createdAt = createdAt; }

    public boolean getIsSampleData() { return isSampleData; }
    public void setIsSampleData(boolean isSampleData) { this.isSampleData = isSampleData; }

    public List<String> getHighlights() { return highlights; }
    public void setHighlights(List<String> highlights) { this.highlights = highlights; }

    public String getTargetAudience() { return targetAudience; }
    public void setTargetAudience(String targetAudience) { this.targetAudience = targetAudience; }

    public String getRequiredResources() { return requiredResources; }
    public void setRequiredResources(String requiredResources) { this.requiredResources = requiredResources; }

    public String getRegistrationDeadline() { return registrationDeadline; }
    public void setRegistrationDeadline(String registrationDeadline) { this.registrationDeadline = registrationDeadline; }

    public boolean isCertificateAvailable() { return certificateAvailable; }
    public void setCertificateAvailable(boolean certificateAvailable) { this.certificateAvailable = certificateAvailable; }

    public String getReviewNote() { return reviewNote; }
    public void setReviewNote(String reviewNote) { this.reviewNote = reviewNote; }

    public String getVendorSubtype() { return vendorSubtype; }
    public void setVendorSubtype(String vendorSubtype) { this.vendorSubtype = vendorSubtype; }

    public String getApprovalMethod() { return approvalMethod; }
    public void setApprovalMethod(String approvalMethod) { this.approvalMethod = approvalMethod; }

    public String getEvidenceFileName() { return evidenceFileName; }
    public void setEvidenceFileName(String evidenceFileName) { this.evidenceFileName = evidenceFileName; }

    public String getEvidenceFileUrl() { return evidenceFileUrl; }
    public void setEvidenceFileUrl(String evidenceFileUrl) { this.evidenceFileUrl = evidenceFileUrl; }

    public String getApprovalMessage() { return approvalMessage; }
    public void setApprovalMessage(String approvalMessage) { this.approvalMessage = approvalMessage; }
}
