package et.edu.dbu.eventhub.domain.model;

import jakarta.persistence.*;

@Entity
@Table(name = "organizer_applications")
public class OrganizerApplication {

    @Id
    private String id;

    private String applicantName;
    private String applicantEmail;
    private String organizationName;
    private String college;
    private String submittedAt;

    @Column(nullable = false)
    private String status = "pending";

    public OrganizerApplication() {}

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getApplicantName() { return applicantName; }
    public void setApplicantName(String applicantName) { this.applicantName = applicantName; }

    public String getApplicantEmail() { return applicantEmail; }
    public void setApplicantEmail(String applicantEmail) { this.applicantEmail = applicantEmail; }

    public String getOrganizationName() { return organizationName; }
    public void setOrganizationName(String organizationName) { this.organizationName = organizationName; }

    public String getCollege() { return college; }
    public void setCollege(String college) { this.college = college; }

    public String getSubmittedAt() { return submittedAt; }
    public void setSubmittedAt(String submittedAt) { this.submittedAt = submittedAt; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
}
