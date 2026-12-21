package et.edu.dbu.eventhub.application;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class ValidationSupportTest {

    @Test
    void validatesEmailAddressesAndFallbacks() {
        assertThat(ValidationSupport.isValidEmail("student@dbu.edu.et")).isTrue();
        assertThat(ValidationSupport.isValidEmail("invalid-email")).isFalse();
        assertThat(ValidationSupport.nonBlankOr("   ", "fallback")).isEqualTo("fallback");
        assertThat(ValidationSupport.firstNonBlank("", null, "  primary  ", "secondary")).isEqualTo("primary");
    }
}
