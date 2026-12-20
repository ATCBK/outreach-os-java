package com.outreach.web;

import com.outreach.service.DashboardService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/api/dashboard")
@RequiredArgsConstructor
public class DashboardController {
    private final DashboardService service;

    @GetMapping("/snapshot")
    public Map<String, Object> snapshot() {
        return service.buildSnapshot();
    }

    @GetMapping("/stats")
    public Map<String, Object> stats() {
        return service.buildStats();
    }
}
