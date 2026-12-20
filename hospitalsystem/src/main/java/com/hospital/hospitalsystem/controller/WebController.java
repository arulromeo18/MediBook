package com.hospital.hospitalsystem.controller;

import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ResponseBody;
import java.util.Map;

@Controller
public class WebController {
    // Serve the React shell for deep links only. Missing API paths must never return HTML.
    @GetMapping({"/", "/doctors", "/doctors/{id}", "/login", "/register",
            "/my-appointments", "/admin", "/doctor/dashboard"})
    public String site() {
        return "forward:/index.html";
    }

    @GetMapping("/healthz")
    @ResponseBody
    public Map<String, String> health() {
        return Map.of("status", "up");
    }
}
