package et.edu.dbu.eventhub.application.controllers;

import et.edu.dbu.eventhub.application.OnboardingService;
import et.edu.dbu.eventhub.domain.UserAccount;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/onboarding")
public class OnboardingController {

    private final OnboardingService onboardingService;

    public OnboardingController(OnboardingService onboardingService) {
        this.onboardingService = onboardingService;
    }

    @GetMapping
    public ResponseEntity<Map<String, Object>> getOnboardingProfile(
            @RequestHeader(value = "Authorization", required = false) String authorizationHeader) {
        UserAccount user = onboardingService.getOnboardingProfile(authorizationHeader);
        return ResponseEntity.ok(Map.of("ok", true, "user", user));
    }

    @PatchMapping
    public ResponseEntity<Map<String, Object>> saveOnboardingProfile(
            @RequestHeader(value = "Authorization", required = false) String authorizationHeader,
            @RequestBody Map<String, Object> payload) {
        UserAccount user = onboardingService.saveOnboardingProfile(authorizationHeader, payload);
        return ResponseEntity.ok(Map.of("ok", true, "user", user));
    }
}
