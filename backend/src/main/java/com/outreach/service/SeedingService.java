package com.outreach.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.outreach.common.JsonUtil;
import com.outreach.config.OutreachProperties;
import com.outreach.entity.Company;
import com.outreach.entity.EmailTemplate;
import com.outreach.entity.Profile;
import com.outreach.mapper.CompanyMapper;
import com.outreach.mapper.EmailTemplateMapper;
import com.outreach.mapper.ProfileMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Service;

import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

/** Port of services/seeding.py + ensure_profile. */
@Service
@RequiredArgsConstructor
public class SeedingService {
    private final ProfileMapper profileMapper;
    private final EmailTemplateMapper templateMapper;
    private final CompanyMapper companyMapper;
    private final JsonUtil json;
    private final OutreachProperties props;
    private final AppSettingsService appSettingsService;
    private final WidgetCatalogService widgetCatalogService;
    private final AutomationRulesService automationRulesService;
    private final EmailGeneratorService emailGeneratorService;

    public static Map<String, String> defaultProfile() {
        Map<String, String> m = new LinkedHashMap<>();
        m.put("full_name", "滕昌保");
        m.put("headline", "AI Agent 研发 · 2028届");
        m.put("email", "");
        m.put("phone", "");
        m.put("school", "信阳学院");
        m.put("major", "人工智能");
        m.put("graduation_year", "2028");
        m.put("github_url", "https://github.com/ATCBK");
        m.put("portfolio_url", "https://ycne39nyvm0t.feishu.cn/wiki/ZAGHw86PViMZFckDFBBcxzUDnae");
        m.put("signature", "滕昌保\n信阳学院 · 人工智能 · 2028届\nGitHub：https://github.com/ATCBK\n作品集：https://ycne39nyvm0t.feishu.cn/wiki/ZAGHw86PViMZFckDFBBcxzUDnae");
        return m;
    }

    public Profile ensureProfile() {
        Profile profile = profileMapper.selectById(1);
        if (profile == null) {
            Map<String, String> def = defaultProfile();
            Profile p = new Profile();
            p.setId(1);
            p.setFullName(def.get("full_name"));
            p.setHeadline(def.get("headline"));
            p.setEmail(def.get("email"));
            p.setPhone(def.get("phone"));
            p.setSchool(def.get("school"));
            p.setMajor(def.get("major"));
            p.setGraduationYear(def.get("graduation_year"));
            p.setGithubUrl(def.get("github_url"));
            p.setPortfolioUrl(def.get("portfolio_url"));
            p.setSignature(def.get("signature"));
            p.setCreatedAt(LocalDateTime.now());
            p.setUpdatedAt(LocalDateTime.now());
            profileMapper.insert(p);
            profile = profileMapper.selectById(1);
        }
        return profile;
    }

    public Map<String, Object> profilePayload(Profile p) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("full_name", nz(p.getFullName()));
        m.put("headline", nz(p.getHeadline()));
        m.put("email", nz(p.getEmail()));
        m.put("phone", nz(p.getPhone()));
        m.put("school", nz(p.getSchool()));
        m.put("major", nz(p.getMajor()));
        m.put("graduation_year", nz(p.getGraduationYear()));
        m.put("github_url", nz(p.getGithubUrl()));
        m.put("portfolio_url", nz(p.getPortfolioUrl()));
        m.put("signature", nz(p.getSignature()));
        m.put("id", p.getId());
        m.put("updated_at", com.outreach.common.PyTime.format(p.getUpdatedAt()));
        return m;
    }

    private static String nz(String s) { return s == null ? "" : s; }

    public Map<String, Integer> seedDefaults() {
        Map<String, Integer> counts = new LinkedHashMap<>();
        counts.put("profile", 0);
        counts.put("profile_fields", 0);
        counts.put("templates", 0);
        counts.put("widgets", 0);
        counts.put("app_settings", 0);
        counts.put("companies", 0);
        counts.put("follow_up_templates", 0);

        // 1. Profile
        Profile profile = profileMapper.selectById(1);
        LocalDateTime now = LocalDateTime.now();
        if (profile == null) {
            Map<String, String> def = defaultProfile();
            Profile p = new Profile();
            p.setId(1);
            p.setFullName(def.get("full_name"));
            p.setHeadline(def.get("headline"));
            p.setEmail(def.get("email"));
            p.setPhone(def.get("phone"));
            p.setSchool(def.get("school"));
            p.setMajor(def.get("major"));
            p.setGraduationYear(def.get("graduation_year"));
            p.setGithubUrl(def.get("github_url"));
            p.setPortfolioUrl(def.get("portfolio_url"));
            p.setSignature(def.get("signature"));
            p.setCreatedAt(now);
            p.setUpdatedAt(now);
            profileMapper.insert(p);
            counts.put("profile", 1);
            profile = profileMapper.selectById(1);
        }
        String candidateEmail = props.getCandidateEmail() == null ? "" : props.getCandidateEmail().trim();
        String candidatePhone = props.getCandidatePhone() == null ? "" : props.getCandidatePhone().trim();
        Map<String, Object> fields = new LinkedHashMap<>();
        if (!candidateEmail.isEmpty() && nz(profile.getEmail()).trim().isEmpty()) {
            fields.put("email", candidateEmail);
            counts.put("profile_fields", counts.get("profile_fields") + 1);
        }
        if (!candidatePhone.isEmpty() && nz(profile.getPhone()).trim().isEmpty()) {
            fields.put("phone", candidatePhone);
            counts.put("profile_fields", counts.get("profile_fields") + 1);
        }
        if (!fields.isEmpty()) {
            fields.put("updated_at", now);
            profileMapper.updateSelective(1, fields);
        }

        // 2. A–F templates (only when strategy / name missing)
        List<EmailTemplate> existing = templateMapper.listAll();
        Set<String> names = new HashSet<>();
        Set<String> strategies = new HashSet<>();
        for (EmailTemplate t : existing) {
            names.add(t.getName());
            if (t.getStrategyType() != null) strategies.add(t.getStrategyType());
        }
        int createdTemplates = 0;
        for (Map<String, Object> def : emailGeneratorService.defaultTemplates()) {
            String strategy = String.valueOf(def.get("strategy_type"));
            String name = String.valueOf(def.get("name"));
            if (strategies.contains(strategy) || names.contains(name)) continue;
            EmailTemplate t = new EmailTemplate();
            t.setName(name);
            t.setDescription((String) def.get("description"));
            t.setStrategyType(strategy);
            t.setSubjectTemplate((String) def.get("subject_template"));
            t.setBodyTemplate((String) def.get("body_template"));
            t.setVariables((String) def.get("variables"));
            t.setUsageCount(0);
            t.setSuccessRate(0);
            t.setIsActive(1);
            t.setTemplateType("initial");
            t.setCreatedAt(now);
            t.setUpdatedAt(now);
            templateMapper.insert(t);
            strategies.add(strategy);
            names.add(name);
            createdTemplates++;
        }
        counts.put("templates", createdTemplates);

        // 3. Widgets only when empty
        counts.put("widgets", widgetCatalogService.seedWidgets());

        // 4. Settings
        counts.put("app_settings", appSettingsService.seedAppSettings());

        // 5. Companies only when empty
        counts.put("companies", seedCompanies());

        // 6. Follow-up template
        int followUp = 0;
        if (templateMapper.listByType("follow_up").isEmpty()) {
            EmailTemplate t = new EmailTemplate();
            t.setName("自动跟进模板");
            t.setDescription("占位模板：可在模板块中编辑正文，自动跟进会使用它。");
            t.setStrategyType(null);
            t.setTemplateType("follow_up");
            t.setSubjectTemplate(EmailGeneratorService.FOLLOW_UP_SUBJECT);
            t.setBodyTemplate(EmailGeneratorService.FOLLOW_UP_BODY);
            t.setVariables("[\"contact_name\", \"contact_company\", \"my_name\", \"my_school\", \"my_github\"]");
            t.setUsageCount(0);
            t.setSuccessRate(0);
            t.setIsActive(1);
            t.setCreatedAt(now);
            t.setUpdatedAt(now);
            templateMapper.insert(t);
            followUp = 1;
        }
        counts.put("follow_up_templates", followUp);
        return counts;
    }

    public int seedCompanies() {
        if (companyMapper.countAll() > 0) return 0;
        try {
            String text = new String(new ClassPathResource("companies_seed.json").getInputStream().readAllBytes(), StandardCharsets.UTF_8);
            List<Map<String, Object>> rows = json.mapper().readValue(text, new TypeReference<List<Map<String, Object>>>() {});
            int created = 0;
            Set<String> seen = new HashSet<>();
            LocalDateTime now = LocalDateTime.now();
            for (Map<String, Object> row : rows) {
                String name = str(row.get("name")).trim();
                if (name.isEmpty() || !seen.add(name.toLowerCase())) continue;
                Integer priority = null;
                Object p = row.get("priority");
                if (p instanceof Number n) priority = n.intValue();
                else if (p instanceof String s && !s.isBlank()) {
                    try { priority = Integer.parseInt(s.trim()); } catch (Exception ignored) {}
                }
                String email = str(row.get("email")).trim().toLowerCase();
                Company c = new Company();
                c.setName(name.length() > 200 ? name.substring(0, 200) : name);
                c.setWebsite(nullIfEmpty(str(row.get("website")).trim()));
                c.setEmail(email.isEmpty() ? null : (email.length() > 200 ? email.substring(0, 200) : email));
                c.setCity(nullIfEmpty(str(row.get("city")).trim()));
                c.setDescription(nullIfEmpty(str(row.get("description")).trim()));
                c.setFundingStage(nullIfEmpty(str(row.get("funding_stage")).trim()));
                c.setCompanySize(nullIfEmpty(str(row.get("company_size")).trim()));
                c.setPriority(priority);
                c.setNotes(nullIfEmpty(str(row.get("notes")).trim()));
                String source = str(row.get("source")).trim();
                c.setSource(source.isEmpty() ? "seed" : source);
                c.setIsDemo(0);
                c.setCreatedAt(now);
                c.setUpdatedAt(now);
                companyMapper.insert(c);
                created++;
            }
            return created;
        } catch (Exception e) {
            return 0;
        }
    }

    private static String str(Object v) { return v == null ? "" : String.valueOf(v); }
    private static String nullIfEmpty(String s) { return s == null || s.isEmpty() ? null : s; }
}
