package et.edu.dbu.eventhub.presentation.controller;

import et.edu.dbu.eventhub.application.service.AuthUseCaseService;
import et.edu.dbu.eventhub.domain.model.UserAccount;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthUseCaseService authService;

    public AuthController(AuthUseCaseService authService) {
        this.authService = authService;
    }

    @GetMapping("/config")
    public Map<String, Object> authConfig() {
        return authService.getAuthPublicConfig();
    }

    @PostMapping("/clerk/sync")
    public ResponseEntity<Map<String, Object>> syncClerkSession(
            @RequestHeader(value = "Authorization", required = false) String authorizationHeader,
            @RequestBody(required = false) Map<String, String> overrides) {
        UserAccount account = authService.verifyAndSyncClerkSession(authorizationHeader, overrides);
        return ResponseEntity.ok(Map.of(
                "ok", true,
                "verified", true,
                "user", account
        ));
    }

    @GetMapping("/users")
    public List<UserAccount> listUsers() {
        return authService.getAllUsers();
    }

    @PostMapping("/logout")
    public Map<String, Object> logout(
            @RequestHeader(value = "Authorization", required = false) String authorizationHeader) {
        authService.revokeLocalSession(authorizationHeader);
        return Map.of("ok", true);
    }

    @PatchMapping("/users/{id}/role")
    public ResponseEntity<UserAccount> updateUserRole(
            @PathVariable String id,
            @RequestBody Map<String, String> body) {
        String role = body.getOrDefault("role", "student");
        return authService.updateUserRole(id, role)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.badRequest().build());
    }

    @PostMapping("/login")
    public ResponseEntity<Map<String, Object>> login(@RequestBody Map<String, String> credentials) {
        String email = credentials.getOrDefault("email", "").trim();
        String password = credentials.getOrDefault("password", "");
        if (!email.matches("^[^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}$") || password.isBlank()) {
            return ResponseEntity.badRequest().body(Map.of(
                    "ok", false,
                    "message", "A valid email and password are required."
            ));
        }
        return authService.authenticateLocal(email, password)
                .<ResponseEntity<Map<String, Object>>>map(user -> ResponseEntity.ok(Map.of(
                        "ok", true,
                        "user", user,
                        "sessionToken", authService.issueLocalSession(user)
                )))
                .orElseGet(() -> ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of(
                        "ok", false,
                        "message", "Invalid email or password."
                )));
    }

    @PostMapping("/register")
    public ResponseEntity<Map<String, Object>> register(@RequestBody Map<String, String> payload) {
        String name = payload.getOrDefault("name", "").trim();
        String email = payload.getOrDefault("email", "").trim();
        String password = payload.getOrDefault("password", "");
        String department = payload.getOrDefault("department", "Computer Science");
        String role = payload.getOrDefault("role", "student");
        if (name.length() < 2 || !email.matches("^[^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}$") || password.length() < 4) {
            return ResponseEntity.badRequest().body(Map.of(
                    "ok", false,
                    "message", "Provide a valid name, email address, and minimum 4-character password."
            ));
        }
        UserAccount created = authService.registerLocalUser(name, email, password, department, role);
        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of(
                "ok", true,
                "user", created,
                "sessionToken", authService.issueLocalSession(created)
        ));
    }
}
