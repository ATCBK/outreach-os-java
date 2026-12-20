package com.outreach.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.outreach.common.JsonUtil;
import com.outreach.config.OutreachProperties;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * OpenAI-compatible chat JSON helper for the app-settings AI provider.
 * Returns null on missing config or any error so callers keep template/rule output.
 */
@Service
@RequiredArgsConstructor
public class AiEnhanceHelper {
    private static final String SYSTEM_PROMPT =
            "You are an expert email writing assistant for job seekers. "
                    + "Provide practical, truthful advice; never invent experience.";

    private final AppSettingsService appSettings;
    private final OutreachProperties props;
    private final JsonUtil json;
    private final ObjectMapper mapper = new ObjectMapper();

    public String appProviderName(Map<String, Object> cfg) {
        String fingerprint = (str(cfg.get("model")) + " " + str(cfg.get("base_url"))).toLowerCase();
        return fingerprint.contains("deepseek") ? "deepseek" : "openai-compatible";
    }

    public Map<String, Object> chatJson(Map<String, Object> cfg, String prompt) {
        if (!appSettings.aiConfigured(cfg)) return null;
        try {
            HttpClient client = HttpClient.newBuilder()
                    .connectTimeout(Duration.ofSeconds(20))
                    .build();
            Map<String, Object> body = new LinkedHashMap<>();
            body.put("model", cfg.get("model"));
            List<Map<String, String>> messages = new ArrayList<>();
            messages.add(Map.of("role", "system", "content", SYSTEM_PROMPT));
            messages.add(Map.of("role", "user", "content", prompt));
            body.put("messages", messages);
            body.put("response_format", Map.of("type", "json_object"));
            body.put("temperature", 0.7);
            String baseUrl = str(cfg.get("base_url"));
            if (baseUrl.endsWith("/")) baseUrl = baseUrl.substring(0, baseUrl.length() - 1);
            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create(baseUrl + "/chat/completions"))
                    .timeout(Duration.ofSeconds(20))
                    .header("Content-Type", "application/json")
                    .header("Authorization", "Bearer " + str(cfg.get("api_key")))
                    .POST(HttpRequest.BodyPublishers.ofString(json.toJson(body), StandardCharsets.UTF_8))
                    .build();
            HttpResponse<String> response = client.send(request, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
            if (response.statusCode() < 200 || response.statusCode() >= 300) return null;
            JsonNode root = mapper.readTree(response.body());
            String content = root.path("choices").path(0).path("message").path("content").asText("");
            String cleaned = stripJsonFences(content);
            JsonNode payload = mapper.readTree(cleaned);
            if (payload == null || !payload.isObject()) return null;
            @SuppressWarnings("unchecked")
            Map<String, Object> out = mapper.convertValue(payload, LinkedHashMap.class);
            return out;
        } catch (Exception e) {
            return null;
        }
    }

    private static String stripJsonFences(String text) {
        String t = text == null ? "" : text.trim();
        if (t.startsWith("```")) {
            String[] lines = t.split("\\r?\\n", -1);
            int start = 1;
            int end = lines.length;
            if (end > start && lines[end - 1].trim().startsWith("```")) end--;
            StringBuilder sb = new StringBuilder();
            for (int i = start; i < end; i++) {
                if (sb.length() > 0) sb.append('\n');
                sb.append(lines[i]);
            }
            t = sb.toString().trim();
        }
        return t;
    }

    public String strategyPrompt(Map<String, Object> contactInfo, Map<String, Object> resumeData) {
        String strategies = """
                - A: 直接展示实力（HR、招聘负责人）
                - B: 请教引路（CTO、创始人、研发总监）
                - C: 技术交流（资深工程师、Agent 架构师）
                - D: 先创造价值（AI 创业公司创始人、产品技术负责人）
                - E: 个性化建立联系（有公开文章/演讲的技术负责人）
                - F: 个人经历与职业建议（资深前辈、行业专家）""";
        return "You are advising a Chinese job seeker on cold-outreach email strategy.\n"
                + "Choose exactly one strategy from A–F:\n\n" + strategies + "\n\n"
                + "Rules: one version per person; never fabricate experience; D requires a real demo,\n"
                + "E requires having genuinely read the person's public content.\n\n"
                + "Contact Information:\n" + json.toJson(contactInfo) + "\n\n"
                + "My Background:\n" + (resumeData == null ? "Not provided" : json.toJson(resumeData)) + "\n\n"
                + "Respond with JSON containing:\n"
                + "- strategy: one of \"A\", \"B\", \"C\", \"D\", \"E\", \"F\"\n"
                + "- confidence: number between 0 and 1\n"
                + "- reason: short explanation in Chinese\n";
    }

    public String enhancementPrompt(String subject, String body, Map<String, Object> contactInfo, Map<String, Object> resumeData) {
        String name = contactInfo.get("name") == null ? "" : String.valueOf(contactInfo.get("name"));
        String title = contactInfo.get("title") == null ? "" : String.valueOf(contactInfo.get("title"));
        String company = contactInfo.get("company") == null ? "" : String.valueOf(contactInfo.get("company"));
        return "Improve the following email to make it more effective, natural, and personalized.\n\n"
                + "Contact: " + name + " - " + title + " at " + company + "\n\n"
                + "Current Subject: " + subject + "\n\n"
                + "Current Body:\n" + body + "\n\n"
                + "Guidelines:\n1. Keep it concise and professional\n"
                + "2. Make it sound natural and authentic (not AI-generated)\n"
                + "3. Add specific personalization based on contact info\n"
                + "4. Maintain the core message but improve clarity and impact\n"
                + "5. Remove generic or cliché phrases\n"
                + "6. Never invent facts, projects or experiences\n\n"
                + "Respond with JSON containing:\n- subject: improved subject line\n"
                + "- body: improved email body\n- improvements: array of changes made\n";
    }

    /** Best-effort enhancement via app-setting AI; returns null to keep template result. */
    public Map<String, Object> enhanceEmail(String subject, String body, Map<String, Object> contactInfo, Map<String, Object> resumeData) {
        Map<String, Object> cfg = appSettings.getAiConfig();
        if (!appSettings.aiConfigured(cfg)) return null;
        Map<String, Object> payload = chatJson(cfg, enhancementPrompt(subject, body, contactInfo, resumeData));
        if (payload == null) return null;
        Object es = payload.get("subject");
        Object eb = payload.get("body");
        if (!(es instanceof String s) || s.trim().isEmpty()) return null;
        if (!(eb instanceof String b) || b.trim().isEmpty()) return null;
        List<Object> improvements = payload.get("improvements") instanceof List<?> l ? new ArrayList<>(l) : new ArrayList<>();
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("subject", s.trim());
        out.put("body", b.trim());
        out.put("improvements", improvements);
        out.put("provider", appProviderName(cfg));
        return out;
    }

    private static String str(Object v) { return v == null ? "" : String.valueOf(v); }
}
