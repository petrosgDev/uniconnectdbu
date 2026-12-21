package et.edu.dbu.eventhub.domain.model;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.Table;

import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "user_accounts")
public class UserAccount {

    @Id
    private String id;

    @Column(nullable = false)
    private String name;

    @Column(nullable = false)
    private String email;

    @Column(nullable = false)
    private String role = "student";

    private String accountGroup = "user";
    private String department = "Computer Science";
    private String studentIdNumber;
    private String username;
    @Column(length = 280)
    private String bio;
    private String phone;
    private String gender;
    private String college;
    private String campus;
    private String yearLevel;
    @Column(columnDefinition = "TEXT")
    private String avatarUrl;
    private String organizationName;
    @Column(length = 500)
    private String organizationDescription;
    private String organizationCategory;
    @Column(columnDefinition = "TEXT")
    private String organizationLogoUrl;
    private String contactPhone;
    private String contactEmail;
    private String vendorSubtype;
    private String verificationStatus;
    private int onboardingStep;
    private boolean onboardingCompleted;
    private int profileCompletion;
    @ElementCollection(fetch = FetchType.EAGER)
    @CollectionTable(name = "user_interests", joinColumns = @JoinColumn(name = "user_id"))
    @Column(name = "interest", length = 100)
    private List<String> interests = new ArrayList<>();
    @ElementCollection(fetch = FetchType.EAGER)
    @CollectionTable(name = "user_event_preferences", joinColumns = @JoinColumn(name = "user_id"))
    @Column(name = "preference", length = 100)
    private List<String> eventPreferences = new ArrayList<>();
    @ElementCollection(fetch = FetchType.EAGER)
    @CollectionTable(name = "user_followed_organizations", joinColumns = @JoinColumn(name = "user_id"))
    @Column(name = "organization_id", length = 160)
    private List<String> followedOrganizations = new ArrayList<>();
    @ElementCollection(fetch = FetchType.EAGER)
    @CollectionTable(name = "user_post_preferences", joinColumns = @JoinColumn(name = "user_id"))
    @Column(name = "preference", length = 100)
    private List<String> postPreferences = new ArrayList<>();
    @ElementCollection(fetch = FetchType.EAGER)
    @CollectionTable(name = "user_notification_preferences", joinColumns = @JoinColumn(name = "user_id"))
    @Column(name = "preference", length = 100)
    private List<String> notificationPreferences = new ArrayList<>();
    @ElementCollection(fetch = FetchType.EAGER)
    @CollectionTable(name = "user_vendor_services", joinColumns = @JoinColumn(name = "user_id"))
    @Column(name = "service", length = 100)
    private List<String> vendorServices = new ArrayList<>();
    private String authProvider = "clerk";
    @JsonIgnore
    private String passwordHash;
    private String createdAt;
    private String lastLoginAt;

    public UserAccount() {}

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getName() { return name; }
    public void setName(String name) { this.name = name; }

    public String getEmail() { return email; }
    public void setEmail(String email) { this.email = email; }

    public String getRole() { return role; }
    public void setRole(String role) { this.role = role; }

    public String getAccountGroup() { return accountGroup; }
    public void setAccountGroup(String accountGroup) { this.accountGroup = accountGroup; }

    public String getPasswordHash() { return passwordHash; }
    public void setPasswordHash(String passwordHash) { this.passwordHash = passwordHash; }

    public String getDepartment() { return department; }
    public void setDepartment(String department) { this.department = department; }

    public String getStudentIdNumber() { return studentIdNumber; }
    public void setStudentIdNumber(String studentIdNumber) { this.studentIdNumber = studentIdNumber; }

    public String getUsername() { return username; }
    public void setUsername(String username) { this.username = username; }

    public String getBio() { return bio; }
    public void setBio(String bio) { this.bio = bio; }

    public String getPhone() { return phone; }
    public void setPhone(String phone) { this.phone = phone; }

    public String getGender() { return gender; }
    public void setGender(String gender) { this.gender = gender; }

    public String getCollege() { return college; }
    public void setCollege(String college) { this.college = college; }

    public String getCampus() { return campus; }
    public void setCampus(String campus) { this.campus = campus; }

    public String getYearLevel() { return yearLevel; }
    public void setYearLevel(String yearLevel) { this.yearLevel = yearLevel; }

    public String getAvatarUrl() { return avatarUrl; }
    public void setAvatarUrl(String avatarUrl) { this.avatarUrl = avatarUrl; }

    public String getOrganizationName() { return organizationName; }
    public void setOrganizationName(String organizationName) { this.organizationName = organizationName; }

    public String getOrganizationDescription() { return organizationDescription; }
    public void setOrganizationDescription(String organizationDescription) { this.organizationDescription = organizationDescription; }

    public String getOrganizationCategory() { return organizationCategory; }
    public void setOrganizationCategory(String organizationCategory) { this.organizationCategory = organizationCategory; }

    public String getOrganizationLogoUrl() { return organizationLogoUrl; }
    public void setOrganizationLogoUrl(String organizationLogoUrl) { this.organizationLogoUrl = organizationLogoUrl; }

    public String getContactPhone() { return contactPhone; }
    public void setContactPhone(String contactPhone) { this.contactPhone = contactPhone; }

    public String getContactEmail() { return contactEmail; }
    public void setContactEmail(String contactEmail) { this.contactEmail = contactEmail; }

    public String getVendorSubtype() { return vendorSubtype; }
    public void setVendorSubtype(String vendorSubtype) { this.vendorSubtype = vendorSubtype; }

    public String getVerificationStatus() { return verificationStatus; }
    public void setVerificationStatus(String verificationStatus) { this.verificationStatus = verificationStatus; }

    public int getOnboardingStep() { return onboardingStep; }
    public void setOnboardingStep(int onboardingStep) { this.onboardingStep = onboardingStep; }

    public boolean isOnboardingCompleted() { return onboardingCompleted; }
    public void setOnboardingCompleted(boolean onboardingCompleted) { this.onboardingCompleted = onboardingCompleted; }

    public int getProfileCompletion() { return profileCompletion; }
    public void setProfileCompletion(int profileCompletion) { this.profileCompletion = profileCompletion; }

    public List<String> getInterests() { return interests; }
    public void setInterests(List<String> interests) { this.interests = interests; }

    public List<String> getEventPreferences() { return eventPreferences; }
    public void setEventPreferences(List<String> eventPreferences) { this.eventPreferences = eventPreferences; }

    public List<String> getFollowedOrganizations() { return followedOrganizations; }
    public void setFollowedOrganizations(List<String> followedOrganizations) { this.followedOrganizations = followedOrganizations; }

    public List<String> getPostPreferences() { return postPreferences; }
    public void setPostPreferences(List<String> postPreferences) { this.postPreferences = postPreferences; }

    public List<String> getNotificationPreferences() { return notificationPreferences; }
    public void setNotificationPreferences(List<String> notificationPreferences) { this.notificationPreferences = notificationPreferences; }

    public List<String> getVendorServices() { return vendorServices; }
    public void setVendorServices(List<String> vendorServices) { this.vendorServices = vendorServices; }

    public String getAuthProvider() { return authProvider; }
    public void setAuthProvider(String authProvider) { this.authProvider = authProvider; }

    public String getCreatedAt() { return createdAt; }
    public void setCreatedAt(String createdAt) { this.createdAt = createdAt; }

    public String getLastLoginAt() { return lastLoginAt; }
    public void setLastLoginAt(String lastLoginAt) { this.lastLoginAt = lastLoginAt; }
}
