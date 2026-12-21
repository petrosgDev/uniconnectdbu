package et.edu.dbu.eventhub.domain.model;

import jakarta.persistence.*;

@Entity
@Table(name = "certificates")
public class Certificate {

    @Id
    private String id;

    @Column(nullable = false, unique = true)
    private String certificateCode;

    private String title;
    private String eventId;
    private String eventName;

    @Column(length = 1500)
    private String eventDescription;

    private String eventDate;
    private String completionDate;

    private String recipientName;
    private String recipientEmail;
    private String recipientUniversityId;
    private String recipientDepartment;
    private String ticketId;

    private String organizerName;
    private String signatoryName;
    private String signatoryTitle;
    private String templateId = "classic-crest";

    @Column(columnDefinition = "TEXT")
    private String logoUrl;

    @Column(columnDefinition = "TEXT")
    private String signatureUrl;

    @Column(length = 500)
    private String includedFields = "fullName,universityId,department";

    private String issueDate;
    private String issuer;
    private String verificationStatus = "verified";
    private int hoursCompleted;

    public Certificate() {}

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getCertificateCode() { return certificateCode; }
    public void setCertificateCode(String certificateCode) { this.certificateCode = certificateCode; }

    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }

    public String getEventId() { return eventId; }
    public void setEventId(String eventId) { this.eventId = eventId; }

    public String getEventName() { return eventName; }
    public void setEventName(String eventName) { this.eventName = eventName; }

    public String getEventDescription() { return eventDescription; }
    public void setEventDescription(String eventDescription) { this.eventDescription = eventDescription; }

    public String getEventDate() { return eventDate; }
    public void setEventDate(String eventDate) { this.eventDate = eventDate; }

    public String getCompletionDate() { return completionDate; }
    public void setCompletionDate(String completionDate) { this.completionDate = completionDate; }

    public String getRecipientName() { return recipientName; }
    public void setRecipientName(String recipientName) { this.recipientName = recipientName; }

    public String getRecipientEmail() { return recipientEmail; }
    public void setRecipientEmail(String recipientEmail) { this.recipientEmail = recipientEmail; }

    public String getRecipientUniversityId() { return recipientUniversityId; }
    public void setRecipientUniversityId(String recipientUniversityId) { this.recipientUniversityId = recipientUniversityId; }

    public String getRecipientDepartment() { return recipientDepartment; }
    public void setRecipientDepartment(String recipientDepartment) { this.recipientDepartment = recipientDepartment; }

    public String getTicketId() { return ticketId; }
    public void setTicketId(String ticketId) { this.ticketId = ticketId; }

    public String getOrganizerName() { return organizerName; }
    public void setOrganizerName(String organizerName) { this.organizerName = organizerName; }

    public String getSignatoryName() { return signatoryName; }
    public void setSignatoryName(String signatoryName) { this.signatoryName = signatoryName; }

    public String getSignatoryTitle() { return signatoryTitle; }
    public void setSignatoryTitle(String signatoryTitle) { this.signatoryTitle = signatoryTitle; }

    public String getTemplateId() { return templateId; }
    public void setTemplateId(String templateId) { this.templateId = templateId; }

    public String getLogoUrl() { return logoUrl; }
    public void setLogoUrl(String logoUrl) { this.logoUrl = logoUrl; }

    public String getSignatureUrl() { return signatureUrl; }
    public void setSignatureUrl(String signatureUrl) { this.signatureUrl = signatureUrl; }

    public String getIncludedFields() { return includedFields; }
    public void setIncludedFields(String includedFields) { this.includedFields = includedFields; }

    public String getIssueDate() { return issueDate; }
    public void setIssueDate(String issueDate) { this.issueDate = issueDate; }

    public String getIssuer() { return issuer; }
    public void setIssuer(String issuer) { this.issuer = issuer; }

    public String getVerificationStatus() { return verificationStatus; }
    public void setVerificationStatus(String verificationStatus) { this.verificationStatus = verificationStatus; }

    public int getHoursCompleted() { return hoursCompleted; }
    public void setHoursCompleted(int hoursCompleted) { this.hoursCompleted = hoursCompleted; }
}
