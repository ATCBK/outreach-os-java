package com.outreach.web;

import com.outreach.common.ApiException;
import com.outreach.service.ApiTokenService;
import com.outreach.service.AutomationRulesService;
import com.outreach.service.SeedingService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequiredArgsConstructor
public class AppController {
    private static final String SCHEMA_REVISION = "0003_scheduled_start_at";

    private final ApiTokenService tokenService;
    private final AutomationRulesService rulesService;
    private final SeedingService seedingService;

    @GetMapping("/")
    public Map<String, Object> root() {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("message", "发邮件 API");
        m.put("version", "2.0.0");
        m.put("status", "running");
        return m;
    }

    @GetMapping("/health")
    public Map<String, Object> health() {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("status", "healthy");
        m.put("database", "connected");
        return m;
    }

    @GetMapping("/api/bootstrap")
    public Map<String, Object> bootstrap() {
        seedingService.ensureProfile();
        List<Map<String, Object>> snap = rulesService.snapshot();
        Map<String, Object> rules = new LinkedHashMap<>();
        for (String type : AutomationRulesService.RULE_TYPES) {
            rules.put(type, rulesService.resolve(snap, type, null));
        }
        Map<String, Object> features = new LinkedHashMap<>();
        features.put("delivery_check", true);
        features.put("reply_check", true);
        features.put("search", true);
        features.put("duplicates", true);
        features.put("import_contacts", true);
        features.put("export", true);
        features.put("automation_rules", true);
        features.put("significance", true);
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("api_token", tokenService.getOrCreateToken());
        m.put("schema_revision", SCHEMA_REVISION);
        m.put("features", features);
        m.put("rules", rules);
        return m;
    }

    @GetMapping("/api/info")
    public Map<String, Object> info() {
        Map<String, Object> endpoints = new LinkedHashMap<>();
        endpoints.put("profile", "/api/profile");
        endpoints.put("widgets", "/api/widgets");
        endpoints.put("widgets_catalog", "/api/widgets/catalog");
        endpoints.put("dashboard", "/api/dashboard/snapshot");
        endpoints.put("resumes", "/api/resumes");
        endpoints.put("contacts", "/api/contacts");
        endpoints.put("templates", "/api/templates");
        endpoints.put("emails", "/api/emails");
        endpoints.put("ai", "/api/ai");
        endpoints.put("dev", "/api/dev");
        endpoints.put("companies", "/api/companies");
        endpoints.put("settings", "/api/settings");
        endpoints.put("campaigns", "/api/campaigns");
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("name", "发邮件 API");
        m.put("version", "2.0.0");
        m.put("endpoints", endpoints);
        return m;
    }
}
