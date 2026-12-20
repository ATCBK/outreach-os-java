package com.outreach.web;

import com.outreach.common.ApiException;
import com.outreach.common.JsonUtil;
import com.outreach.entity.Contact;
import com.outreach.entity.Resume;
import com.outreach.mapper.ContactMapper;
import com.outreach.mapper.ResumeMapper;
import com.outreach.config.OutreachProperties;
import com.outreach.service.AiService;
import com.outreach.service.AppSettingsService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** Port of api/ai.py. */
@RestController
@RequestMapping("/api/ai")
@RequiredArgsConstructor
public class AiController {
    private final ContactMapper contactMapper;
    private final ResumeMapper resumeMapper;
    private final AiService aiService;
    private final AppSettingsService appSettingsService;
    private final OutreachProperties props;
    private final JsonUtil json;

    private static String str(Object v) { return v == null ? "" : String.valueOf(v); }

    private static Integer toInt(Object v) {
        if (v == null) return null;
        if (v instanceof Number n) return n.intValue();
        try {
            String s = String.valueOf(v).trim();
            return s.isEmpty() ? null : Integer.parseInt(s);
        } catch (Exception e) {
            return null;
        }
    }

    private Contact requireContact(Map<String, Object> body) {
        Integer contactId = toInt(body.get("contact_id"));
        if (contactId == null) throw ApiException.unprocessable("contact_id: field required");
        Contact contact = contactMapper.selectById(contactId);
        if (contact == null) throw ApiException.notFound("Contact not found");
        return contact;
    }

    private Resume optionalResume(Map<String, Object> body) {
        Integer resumeId = toInt(body.get("resume_id"));
        if (resumeId == null || resumeId == 0) return null;
        return resumeMapper.selectById(resumeId);
    }

    @PostMapping("/recommend-strategy")
    public Map<String, Object> recommendStrategy(@RequestBody(required = false) Map<String, Object> body) {
        if (body == null) body = new LinkedHashMap<>();
        Contact contact = requireContact(body);

        Map<String, Object> contactInfo = new LinkedHashMap<>();
        contactInfo.put("name", contact.getName());
        contactInfo.put("title", contact.getTitle());
        contactInfo.put("company", contact.getCompany());
        contactInfo.put("category", contact.getCategory());
        contactInfo.put("notes", contact.getNotes());

        Map<String, Object> resumeData = null;
        Resume resume = optionalResume(body);
        if (resume != null) {
            resumeData = new LinkedHashMap<>();
            resumeData.put("full_name", resume.getFullName());
            resumeData.put("summary", resume.getSummary());
            resumeData.put("skills", json.parse(resume.getSkills()));
            resumeData.put("experience", json.parse(resume.getExperience()));
        }

        // Prefer the local AppSetting AI (OpenAI-compatible, e.g. DeepSeek).
        Map<String, Object> appConfig = appSettingsService.getAiConfig();
        Map<String, Object> appResult = aiService.recommendStrategyWithConfig(appConfig, contactInfo, resumeData);
        if (appResult != null) return appResult;

        // Env-configured providers; degrades to rule-based advice on any failure.
        try {
            return aiService.recommendStrategy(contactInfo, resumeData);
        } catch (Exception e) {
            return aiService.fallbackStrategy(contactInfo);
        }
    }

    @PostMapping("/enhance-email")
    public Map<String, Object> enhanceEmail(@RequestBody(required = false) Map<String, Object> body) {
        if (body == null) body = new LinkedHashMap<>();
        String subject = body.get("subject") == null ? null : String.valueOf(body.get("subject"));
        String bodyText = body.get("body") == null ? null : String.valueOf(body.get("body"));
        if (subject == null) throw ApiException.unprocessable("subject: field required");
        if (bodyText == null) throw ApiException.unprocessable("body: field required");
        Contact contact = requireContact(body);

        Map<String, Object> contactInfo = new LinkedHashMap<>();
        contactInfo.put("name", contact.getName());
        contactInfo.put("title", contact.getTitle());
        contactInfo.put("company", contact.getCompany());
        contactInfo.put("category", contact.getCategory());

        Map<String, Object> resumeData = null;
        Resume resume = optionalResume(body);
        if (resume != null) {
            resumeData = new LinkedHashMap<>();
            resumeData.put("full_name", resume.getFullName());
            resumeData.put("summary", resume.getSummary());
            resumeData.put("skills", json.parse(resume.getSkills()));
        }

        // Prefer the local AppSetting AI; failures return null and fall through.
        Map<String, Object> appConfig = appSettingsService.getAiConfig();
        Map<String, Object> appResult = aiService.enhanceEmailWithConfig(appConfig, subject, bodyText, contactInfo, resumeData);
        if (appResult != null) return appResult;

        try {
            return aiService.enhanceEmail(subject, bodyText, contactInfo, resumeData);
        } catch (Exception e) {
            Map<String, Object> out = new LinkedHashMap<>();
            out.put("subject", subject);
            out.put("body", bodyText);
            out.put("error", "AI enhancement unavailable");
            return out;
        }
    }

    @PostMapping("/check-naturalness")
    public Map<String, Object> checkNaturalness(@RequestBody(required = false) Map<String, Object> body) {
        if (body == null) body = new LinkedHashMap<>();
        Object emailBody = body.get("email_body");
        if (emailBody == null) throw ApiException.unprocessable("email_body: field required");
        return aiService.checkNaturalness(String.valueOf(emailBody));
    }

    @GetMapping("/providers")
    public Map<String, Object> providers() {
        List<Map<String, Object>> providers = new ArrayList<>();

        Map<String, Object> openai = new LinkedHashMap<>();
        openai.put("name", "openai");
        openai.put("model", props.getAi().getOpenaiModel());
        openai.put("configured", props.getAi().getOpenaiApiKey() != null && !props.getAi().getOpenaiApiKey().isEmpty());
        providers.add(openai);

        Map<String, Object> anthropic = new LinkedHashMap<>();
        anthropic.put("name", "anthropic");
        anthropic.put("model", props.getAi().getAnthropicModel());
        anthropic.put("configured", props.getAi().getAnthropicApiKey() != null && !props.getAi().getAnthropicApiKey().isEmpty());
        providers.add(anthropic);

        String defaultProvider = props.getAi().getDefaultProvider();
        Map<String, Object> appConfig = appSettingsService.getAiConfig();
        if (appSettingsService.aiConfigured(appConfig)) {
            String providerName = aiService.appProviderName(appConfig);
            Map<String, Object> app = new LinkedHashMap<>();
            app.put("name", providerName);
            app.put("model", str(appConfig.get("model")));
            app.put("configured", true);
            providers.add(app);
            defaultProvider = providerName;
        }

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("providers", providers);
        out.put("default", defaultProvider);
        return out;
    }
}
