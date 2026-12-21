package et.edu.dbu.eventhub.application;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class ValidationSupportTest {

    @Test
    void validatesEmailAddressesAndFallbacks() {
        assertThat(ValidationSupport.isValidEmail("student@dbu.edu.et")).isTrue();
        assertThat(ValidationSupport.isValidEmail("  student@dbu.edu.et  ")).isTrue();
        assertThat(ValidationSupport.isValidEmail("invalid-email")).isFalse();
        assertThat(ValidationSupport.nonBlankOr("   ", "fallback")).isEqualTo("fallback");
        assertThat(ValidationSupport.firstNonBlank("", null, "  primary  ", "secondary")).isEqualTo("primary");
    }

    @Test
    void validatesPhoneNumbersUsernamesStudentIdsAndUrls() {
        assertThat(ValidationSupport.isValidPhone("+251 91 245 7890")).isTrue();
        assertThat(ValidationSupport.isValidPhone("0912345678")).isTrue();
        assertThat(ValidationSupport.isValidPhone("+1 (555) 123-4567")).isTrue();
        assertThat(ValidationSupport.isValidPhone("+251 91 234")).isFalse();
        assertThat(ValidationSupport.isValidPhone("123+456789")).isFalse();
        assertThat(ValidationSupport.isValidPhone("+251 (91 234 5678")).isFalse();
        assertThat(ValidationSupport.isValidPhone("abc-1234567")).isFalse();

        assertThat(ValidationSupport.isValidUsername("dbu_student.01")).isTrue();
        assertThat(ValidationSupport.isValidUsername("ab")).isFalse();
        assertThat(ValidationSupport.isValidUsername("bad user")).isFalse();

        assertThat(ValidationSupport.isValidStudentId("DBU/1234/26")).isTrue();
        assertThat(ValidationSupport.isValidStudentId("a")).isFalse();
        assertThat(ValidationSupport.isValidStudentId("DBU 1234")).isFalse();

        assertThat(ValidationSupport.isValidHttpUrl("https://dbu.edu.et")).isTrue();
        assertThat(ValidationSupport.isValidHttpUrl("javascript:alert(1)")).isFalse();
    }
}
