package com.outreach.config;

import com.outreach.service.ApiTokenService;
import com.outreach.service.AppSettingsService;
import com.outreach.service.AutomationRulesService;
import com.outreach.service.SeedingService;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

import java.util.Map;

/**
 * Startup seeding — port of FastAPI lifespan: encrypt legacy plaintext
 * secrets, seed default rules/profile/templates/widgets/settings/companies,
 * ensure the local API token exists.
 */
@Component
@Order(1)
@RequiredArgsConstructor
public class StartupSeeder implements ApplicationRunner {
    private static final Logger log = LoggerFactory.getLogger(StartupSeeder.class);

    private final AppSettingsService appSettingsService;
    private final AutomationRulesService automationRulesService;
    private final SeedingService seedingService;
    private final ApiTokenService apiTokenService;

    @Override
    public void run(ApplicationArguments args) {
        try {
            int encrypted = appSettingsService.migratePlaintextSecrets();
            if (encrypted > 0) log.info("Encrypted {} settings blob(s) at rest", encrypted);
            int rules = automationRulesService.seedDefaults();
            Map<String, Integer> counts = seedingService.seedDefaults();
            counts.put("automation_rules", rules);
            apiTokenService.getOrCreateToken();
            log.info("Seed complete: {}", counts);
        } catch (Exception e) {
            log.error("Startup seeding failed: {}", e.getMessage(), e);
        }
    }
}
