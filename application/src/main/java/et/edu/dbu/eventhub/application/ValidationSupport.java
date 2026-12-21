package et.edu.dbu.eventhub.application;

import java.net.URI;
import java.util.regex.Pattern;

/**
 * Shared validation and string normalization helpers for application use cases.
 */
public final class ValidationSupport {

    private static final Pattern EMAIL_PATTERN = Pattern.compile("^[^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}$");
    private static final Pattern PHONE_PATTERN = Pattern.compile("^\\+?[\\d\\s\\-()]+$");
    private static final Pattern USERNAME_PATTERN = Pattern.compile("^[a-zA-Z0-9._]{3,30}$");
    private static final Pattern STUDENT_ID_PATTERN = Pattern.compile("^[a-zA-Z0-9/_-]{3,64}$");

    private ValidationSupport() {}

    public static boolean isValidEmail(String email) {
        if (email == null) {
            return false;
        }
        String clean = email.trim();
        return clean.length() <= 254 && EMAIL_PATTERN.matcher(clean).matches();
    }

    public static boolean isValidPhone(String phone) {
        if (phone == null) {
            return false;
        }
        String clean = phone.trim();
        if (clean.isEmpty() || !PHONE_PATTERN.matcher(clean).matches()) {
            return false;
        }
        int balance = 0;
        int digitCount = 0;
        for (int i = 0; i < clean.length(); i++) {
            char ch = clean.charAt(i);
            if (ch == '(') balance++;
            else if (ch == ')') balance--;
            if (balance < 0) return false;
            if (Character.isDigit(ch)) digitCount++;
        }
        if (balance != 0 || digitCount < 7 || digitCount > 15) {
            return false;
        }
        return !clean.startsWith("+251") || digitCount == 12;
    }

    public static boolean isValidUsername(String username) {
        return username != null && USERNAME_PATTERN.matcher(username.trim()).matches();
    }

    public static boolean isValidStudentId(String studentId) {
        return studentId != null && STUDENT_ID_PATTERN.matcher(studentId.trim()).matches();
    }

    public static boolean isValidHttpUrl(String url) {
        if (url == null || url.isBlank()) {
            return false;
        }
        try {
            URI uri = URI.create(url.trim());
            String scheme = uri.getScheme();
            return ("http".equalsIgnoreCase(scheme) || "https".equalsIgnoreCase(scheme))
                    && uri.getHost() != null
                    && !uri.getHost().isBlank();
        } catch (IllegalArgumentException ex) {
            return false;
        }
    }

    public static String nonBlankOr(String value, String fallback) {
        return (value != null && !value.isBlank()) ? value.trim() : fallback;
    }

    public static String firstNonBlank(String... values) {
        for (String v : values) {
            if (v != null && !v.isBlank()) {
                return v.trim();
            }
        }
        return null;
    }
}
