package et.edu.dbu.eventhub.application;

import et.edu.dbu.eventhub.domain.ForbiddenException;
import et.edu.dbu.eventhub.domain.ValidationException;
import et.edu.dbu.eventhub.domain.UserAccount;
import et.edu.dbu.eventhub.domain.UserAccountRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.function.Consumer;

/**
 * Application use cases for loading and updating role-allowlisted member onboarding profiles.
 */
@Service
public class OnboardingService {

    private final AuthService authUseCaseService;
    private final UserAccountRepository userRepository;

    public OnboardingService(
            AuthService authUseCaseService,
            UserAccountRepository userRepository) {
        this.authUseCaseService = authUseCaseService;
        this.userRepository = userRepository;
    }

    @Transactional
    public UserAccount getOnboardingProfile(String authorizationHeader) {
        UserAccount user = authUseCaseService.getAuthenticatedAccount(authorizationHeader);
        if ("admin".equals(user.getRole())) {
            throw new ForbiddenException("Administrator accounts do not use member onboarding.");
        }
        return user;
    }

    @Transactional
    public UserAccount saveOnboardingProfile(String authorizationHeader, Map<String, Object> input) {
        UserAccount user = authUseCaseService.getAuthenticatedAccount(authorizationHeader);
        if (!"student".equals(user.getRole()) && !"organizer".equals(user.getRole())) {
            throw new ForbiddenException("Administrator accounts do not use member onboarding.");
        }

        if ("student".equals(user.getRole())) {
            applyStudentFields(user, input);
        } else {
            applyOrganizerFields(user, input);
        }
        setStringList(input, "notificationPreferences", 50, user::setNotificationPreferences);

        if (input.containsKey("onboardingStep")) {
            int step = readInteger(input.get("onboardingStep"), "onboardingStep");
            int maxSteps = "organizer".equals(user.getRole()) ? 5 : 9;
            if (step < 0 || step > maxSteps) {
                throw new ValidationException("onboardingStep is outside the available steps.");
            }
            user.setOnboardingStep(step);
        }
        if (input.containsKey("onboardingCompleted")) {
            Object value = input.get("onboardingCompleted");
            if (!(value instanceof Boolean completed)) {
                throw new ValidationException("onboardingCompleted must be a boolean.");
            }
            user.setOnboardingCompleted(completed);
        }

        user.setProfileCompletion(computeProfileCompletion(user));
        return userRepository.save(user);
    }

    private void applyStudentFields(UserAccount user, Map<String, Object> input) {
        setString(input, "name", 120, user::setName);
        setString(input, "username", 30, user::setUsername);
        setString(input, "bio", 280, user::setBio);
        setString(input, "phone", 40, user::setPhone);
        setString(input, "gender", 40, user::setGender);
        setString(input, "college", 200, user::setCollege);
        setString(input, "department", 200, user::setDepartment);
        setString(input, "campus", 120, user::setCampus);
        setString(input, "yearLevel", 80, user::setYearLevel);
        setString(input, "studentIdNumber", 64, user::setStudentIdNumber);
        setString(input, "avatarUrl", 3_000_000, user::setAvatarUrl);

        if (input.containsKey("name") && (user.getName() == null || user.getName().length() < 2)) {
            throw new ValidationException("Full name must be at least 2 characters.");
        }
        if (input.containsKey("phone") && user.getPhone() != null && !user.getPhone().isBlank()
                && !ValidationSupport.isValidPhone(user.getPhone())) {
            throw new ValidationException("Enter a valid phone number (7–15 digits, or +251 followed by 9 digits).");
        }
        if (input.containsKey("studentIdNumber") && user.getStudentIdNumber() != null && !user.getStudentIdNumber().isBlank()
                && !ValidationSupport.isValidStudentId(user.getStudentIdNumber())) {
            throw new ValidationException("Student ID must be 3–64 characters using letters, numbers, /, -, or _.");
        }

        if (input.containsKey("username")) {
            String username = user.getUsername();
            if (!ValidationSupport.isValidUsername(username)) {
                throw new ValidationException("Username must be 3–30 characters using letters, numbers, periods, or underscores.");
            }
            boolean duplicate = userRepository.findByUsernameIgnoreCase(username)
                    .filter(existing -> !existing.getId().equals(user.getId()))
                    .isPresent();
            if (duplicate) {
                throw new ValidationException("That username is already in use.");
            }
        }

        setStringList(input, "interests", 50, user::setInterests);
        setStringList(input, "eventPreferences", 50, user::setEventPreferences);
        setStringList(input, "followedOrganizations", 50, user::setFollowedOrganizations);
        setStringList(input, "postPreferences", 50, user::setPostPreferences);
    }

    private void applyOrganizerFields(UserAccount user, Map<String, Object> input) {
        setString(input, "organizationName", 160, user::setOrganizationName);
        setString(input, "organizationLogoUrl", 3_000_000, user::setOrganizationLogoUrl);
        setString(input, "organizationDescription", 500, user::setOrganizationDescription);
        setString(input, "organizationCategory", 100, user::setOrganizationCategory);
        setString(input, "contactPhone", 40, user::setContactPhone);
        setString(input, "contactEmail", 254, user::setContactEmail);
        setString(input, "vendorSubtype", 40, user::setVendorSubtype);
        setStringList(input, "vendorServices", 50, user::setVendorServices);

        if (input.containsKey("organizationName") && user.getOrganizationName() != null
                && !user.getOrganizationName().isBlank() && user.getOrganizationName().length() < 2) {
            throw new ValidationException("Organization name must be at least 2 characters.");
        }
        if (input.containsKey("contactPhone") && user.getContactPhone() != null && !user.getContactPhone().isBlank()
                && !ValidationSupport.isValidPhone(user.getContactPhone())) {
            throw new ValidationException("Enter a valid contact phone number (7–15 digits, or +251 followed by 9 digits).");
        }
        if (input.containsKey("contactEmail") && user.getContactEmail() != null && !user.getContactEmail().isBlank()
                && !ValidationSupport.isValidEmail(user.getContactEmail())) {
            throw new ValidationException("Enter a valid contact email address.");
        }
    }

    private int computeProfileCompletion(UserAccount user) {
        List<Object> completionFields = "student".equals(user.getRole())
                ? Arrays.asList(
                        user.getName(), user.getUsername(), user.getAvatarUrl(), user.getBio(), user.getPhone(),
                        user.getGender(), user.getCollege(), user.getDepartment(), user.getYearLevel(),
                        user.getCampus(), user.getStudentIdNumber(), user.getInterests().size(),
                        user.getEventPreferences().size(), user.getFollowedOrganizations().size(), user.getPostPreferences().size())
                : Arrays.asList(
                        user.getOrganizationName(), user.getOrganizationLogoUrl(), user.getOrganizationDescription(),
                        user.getOrganizationCategory(),
                        user.getContactEmail() == null ? user.getEmail() : user.getContactEmail(),
                        user.getContactPhone() == null ? user.getPhone() : user.getContactPhone());
        long complete = completionFields.stream()
                .filter(value -> value != null && !value.toString().isBlank() && !"0".equals(value.toString()))
                .count();
        return (int) Math.round(100.0 * complete / completionFields.size());
    }

    private void setString(Map<String, Object> input, String key, int maxLength, Consumer<String> setter) {
        if (!input.containsKey(key)) return;
        Object value = input.get(key);
        if (!(value instanceof String text) || text.length() > maxLength) {
            throw new ValidationException(key + " must be a string of " + maxLength + " characters or fewer.");
        }
        setter.accept(text.trim());
    }

    private void setStringList(Map<String, Object> input, String key, int maxItems, Consumer<List<String>> setter) {
        if (!input.containsKey(key)) return;
        Object value = input.get(key);
        if (!(value instanceof List<?> values) || values.size() > maxItems) {
            throw new ValidationException(key + " must be a list of up to " + maxItems + " items.");
        }
        if (values.stream().anyMatch(item -> !(item instanceof String))) {
            throw new ValidationException(key + " may only contain text values.");
        }
        List<String> items = new ArrayList<>(values.stream()
                .map(String.class::cast)
                .map(String::trim)
                .filter(item -> !item.isEmpty())
                .map(item -> item.substring(0, Math.min(item.length(), 100)))
                .distinct()
                .toList());
        setter.accept(items);
    }

    private int readInteger(Object value, String fieldName) {
        if (!(value instanceof Number number) || number.doubleValue() % 1 != 0) {
            throw new ValidationException(fieldName + " must be an integer.");
        }
        return number.intValue();
    }
}
