package et.edu.dbu.eventhub.presentation;

import org.springframework.core.io.ClassPathResource;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.server.ResponseStatusException;

/**
 * UI-only presentation controller that forwards client-side React Router paths
 * to the bundled static index.html without handling any API or business logic.
 */
@Controller
public class UiRouteController {

    @GetMapping({
            "/",
            "/events",
            "/posts",
            "/event-details",
            "/organizer/**",
            "/auth",
            "/onboarding",
            "/student-dashboard",
            "/tickets",
            "/certificates",
            "/organizer-dashboard",
            "/vendor-dashboard",
            "/create-event",
            "/qr-scanner",
            "/admin-dashboard"
    })
    public String forwardUiRoutes() {
        if (!new ClassPathResource("static/index.html").exists()) {
            throw new ResponseStatusException(
                    HttpStatus.NOT_FOUND,
                    "Frontend UI bundle not built in classpath:/static/index.html"
            );
        }
        return "forward:/index.html";
    }
}
