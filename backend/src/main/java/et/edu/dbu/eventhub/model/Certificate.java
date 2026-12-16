package et.edu.dbu.eventhub.model;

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
    private String recipientName;
    private String recipientDepartment;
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

    public String getRecipientName() { return recipientName; }
    public void setRecipientName(String recipientName) { this.recipientName = recipientName; }

    public String getRecipientDepartment() { return recipientDepartment; }
    public void setRecipientDepartment(String recipientDepartment) { this.recipientDepartment = recipientDepartment; }

    public String getIssueDate() { return issueDate; }
    public void setIssueDate(String issueDate) { this.issueDate = issueDate; }

    public String getIssuer() { return issuer; }
    public void setIssuer(String issuer) { this.issuer = issuer; }

    public String getVerificationStatus() { return verificationStatus; }
    public void setVerificationStatus(String verificationStatus) { this.verificationStatus = verificationStatus; }

    public int getHoursCompleted() { return hoursCompleted; }
    public void setHoursCompleted(int hoursCompleted) { this.hoursCompleted = hoursCompleted; }
}
