package et.edu.dbu.eventhub.presentation.controller;

import org.springframework.core.io.ClassPathResource;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.server.ResponseStatusException;

/**
 * Forwards React Router client routes to static/index.html when the SPA bundle is present.
 */
@Controller
public class SpaForwardController {

    @GetMapping({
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
    public String forwardSpaRoutes() {
        if (!new ClassPathResource("static/index.html").exists()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Frontend bundle not built in static/index.html");
        }
        return "forward:/index.html";
    }
}
