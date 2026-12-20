package com.outreach.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.outreach.common.JsonUtil;
import com.outreach.entity.Company;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** Port of services/company_analyzer.py: AI (OpenAI-compatible) with rule fallback. */
@Service
@RequiredArgsConstructor
public class CompanyAnalyzerService {
    private static final List<String> AI_KEYWORDS = List.of(
            "AI", "人工智能", "大模型", "Agent", "智能体", "LLM",
            "机器学习", "深度学习", "NLP", "机器人");
    private static final List<String> TIER1_CITIES = List.of("北京", "上海", "深圳", "杭州", "广州");

    private static final List<String[]> CATEGORY_RULES = List.of(
            new String[]{"大模型公司", "大模型", "LLM", "基座模型", "通用人工智能", "AGI"},
            new String[]{"AI Agent", "agent", "智能体"},
            new String[]{"AI 应用", "AI", "人工智能", "机器学习", "深度学习", "NLP", "AIGC"},
            new String[]{"机器人", "机器人", "具身"},
            new String[]{"互联网大厂", "互联网", "电商", "社交", "视频", "游戏"},
            new String[]{"SaaS / 企业服务", "SaaS", "企业服务", "云服务", "数据库"}
    );

    private static final DateTimeFormatter ISO_SECONDS = DateTimeFormatter.ofPattern("yyyy-MM-dd'T'HH:mm:ss");

    private final AppSettingsService appSettingsService;
    private final JsonUtil json;
    private final ObjectMapper mapper = new ObjectMapper();

    public static String classifyCompany(Company company) {
        String haystack = ((company.getName() == null ? "" : company.getName()) + " "
                + (company.getDescription() == null ? "" : company.getDescription())).toLowerCase();
        for (String[] rule : CATEGORY_RULES) {
            String category = rule[0];
            for (int i = 1; i < rule.length; i++) {
                if (haystack.contains(rule[i].toLowerCase())) return category;
            }
        }
        return "其他";
    }

    private static String nowIso() {
        return LocalDateTime.now().format(ISO_SECONDS);
    }

    private static String strip(String s) { return s == null ? "" : s.trim(); }

    private static String slice(String s, int max) {
        if (s == null) return "";
        if (s.length() <= max) return s;
        return s.substring(0, max);
    }

    public Map<String, Object> fallbackAnalysis(Company company) {
        String description = strip(company.getDescription());
        String city = strip(company.getCity());
        String funding = strip(company.getFundingStage());
        Integer priority = company.getPriority();

        String lowered = description.toLowerCase();
        boolean keywordHit = false;
        for (String kw : AI_KEYWORDS) {
            if (lowered.contains(kw.toLowerCase())) { keywordHit = true; break; }
        }
        boolean tier1 = false;
        for (String name : TIER1_CITIES) {
            if (city.contains(name)) { tier1 = true; break; }
        }

        String level;
        if (keywordHit && (Integer.valueOf(1).equals(priority) || tier1)) level = "高";
        else if (keywordHit || Integer.valueOf(1).equals(priority) || tier1) level = "中";
        else level = "低";

        List<String> reasonParts = new ArrayList<>();
        if (!city.isEmpty()) reasonParts.add("公司位于" + city);
        if (!description.isEmpty()) reasonParts.add("业务方向为" + slice(description, 60));
        if (!funding.isEmpty()) reasonParts.add("融资阶段为" + funding);
        reasonParts.add((keywordHit || tier1)
                ? "与 AI Agent / 大模型应用方向匹配度较高"
                : "建议结合岗位要求进一步判断匹配度");

        List<String> highlights = new ArrayList<>();
        highlights.add("AI Agent 执行链路与工具调用工程经验");
        highlights.add("科大讯飞智能体开发经历");
        highlights.add("企业级 Agent 平台核心研发经历");
        if (!description.isEmpty()) highlights.add(0, "业务方向：" + slice(description, 40));

        String angle;
        if (funding.contains("融资") || funding.contains("轮")) {
            angle = "结合公司融资与团队扩张节奏，突出可快速上手的 Agent 工程能力";
        } else if (keywordHit) {
            angle = "从 AI Agent 工程实践与公司业务方向的技术契合点切入";
        } else if (!city.isEmpty()) {
            angle = "从" + city + "本地实习与长期投入意愿切入";
        } else {
            angle = "从人工智能专业背景与 AI Agent 项目经验切入";
        }

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("match_level", level);
        out.put("category", classifyCompany(company));
        out.put("reason", String.join("；", reasonParts));
        out.put("highlights", highlights);
        out.put("angle", angle);
        out.put("ai_used", false);
        out.put("analyzed_at", nowIso());
        return out;
    }

    private static String stripJsonFences(String text) {
        String t = text == null ? "" : text.trim();
        if (t.startsWith("```")) {
            String[] lines = t.split("\\r?\\n", -1);
            int start = lines.length > 0 ? 1 : 0;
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

    private static boolean truthy(Object value) {
        if (value == null) return false;
        if (value instanceof Boolean b) return b;
        if (value instanceof String s) return !s.isEmpty();
        if (value instanceof List<?> l) return !l.isEmpty();
        if (value instanceof Map<?, ?> m) return !m.isEmpty();
        if (value instanceof Number n) return n.doubleValue() != 0;
        return true;
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> normalizeAiPayload(Map<String, Object> payload, Company company) {
        Object matchRaw = payload.get("match_level");
        if (!truthy(matchRaw)) matchRaw = payload.get("匹配度");
        if (!truthy(matchRaw)) matchRaw = "中";

        Object reasonRaw = payload.get("reason");
        if (!truthy(reasonRaw)) reasonRaw = payload.get("匹配原因");
        String reason = reasonRaw == null ? "" : String.valueOf(reasonRaw);

        Object highlightsRaw = payload.get("highlights");
        boolean highlightsFalsy = highlightsRaw == null
                || (highlightsRaw instanceof String hs0 && hs0.isEmpty())
                || (highlightsRaw instanceof List<?> l && l.isEmpty());
        if (highlightsFalsy) {
            Object cn = payload.get("突出重点");
            if (cn != null) highlightsRaw = cn;
            else highlightsRaw = List.of();
        }
        Object angleRaw = payload.get("angle");
        if (!truthy(angleRaw)) angleRaw = payload.get("切入角度");
        String angle = angleRaw == null ? "" : String.valueOf(angleRaw);

        List<String> highlights = new ArrayList<>();
        if (highlightsRaw instanceof String hs) {
            for (String line : hs.replace("、", "\n").split("\\r?\\n")) {
                if (!line.trim().isEmpty()) highlights.add(line.trim());
            }
        } else if (highlightsRaw instanceof List<?> list) {
            for (Object item : list) {
                String s = item == null ? "None" : String.valueOf(item).trim();
                if (!s.isEmpty()) highlights.add(s);
            }
        }
        if (highlights.size() > 5) highlights = new ArrayList<>(highlights.subList(0, 5));

        if (!truthy(reason)) reason = String.valueOf(fallbackAnalysis(company).get("reason"));
        if (!truthy(angle)) angle = String.valueOf(fallbackAnalysis(company).get("angle"));

        Object categoryRaw = payload.get("category");
        String category = !truthy(categoryRaw) ? classifyCompany(company) : String.valueOf(categoryRaw);

        String matchLevel = String.valueOf(matchRaw).trim();
        if (matchLevel.isEmpty()) matchLevel = "中";

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("match_level", matchLevel);
        out.put("category", category);
        out.put("reason", reason.trim());
        out.put("highlights", highlights);
        out.put("angle", angle.trim());
        out.put("ai_used", true);
        out.put("analyzed_at", nowIso());
        return out;
    }

    private static String strOr(Object v, String def) {
        if (v == null) return def;
        String s = String.valueOf(v);
        return s.isEmpty() ? def : s;
    }

    private String buildPrompt(Company company) {
        return "你是一个资深的求职顾问。请分析以下公司信息并给出投递建议。\n"
                + "请在 JSON 中额外给出 \"category\" 字段，取值必须是以下之一：\n"
                + "大模型公司 / AI Agent / AI 应用 / 机器人 / 互联网大厂 / SaaS / 企业服务 / 其他。\n\n"
                + "公司名：" + strOr(company.getName(), "") + "\n"
                + "官网：" + strOr(company.getWebsite(), "无") + "\n"
                + "城市：" + strOr(company.getCity(), "") + "\n"
                + "业务描述：" + strOr(company.getDescription(), "") + "\n"
                + "融资阶段：" + strOr(company.getFundingStage(), "无") + "\n"
                + "公司规模：" + strOr(company.getCompanySize(), "无") + "\n"
                + "备注：" + strOr(company.getNotes(), "无") + "\n\n"
                + "候选人是 2028 届人工智能专业学生，方向为 AI Agent 开发，有科大讯飞智能体开发经历和企业级 Agent 平台研发经历。\n\n"
                + "请只输出 JSON（不要 Markdown），字段如下：\n"
                + "{\n"
                + "    \"match_level\": \"高/中/低\",\n"
                + "    \"category\": \"上面给出的分类之一\",\n"
                + "    \"reason\": \"为什么这个候选人与该公司匹配\",\n"
                + "    \"highlights\": [\"应该在邮件中强调的 3-5 个点\"],\n"
                + "    \"angle\": \"最佳沟通切入点\"\n"
                + "}";
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> callAi(Map<String, Object> cfg, Company company) throws Exception {
        String prompt = buildPrompt(company);
        HttpClient client = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(20))
                .build();
        String baseUrl = strOr(cfg.get("base_url"), "").trim();
        if (baseUrl.endsWith("/")) baseUrl = baseUrl.substring(0, baseUrl.length() - 1);

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("model", cfg.get("model"));
        List<Map<String, String>> messages = new ArrayList<>();
        messages.add(Map.of("role", "user", "content", prompt));
        body.put("messages", messages);
        body.put("response_format", Map.of("type", "json_object"));

        HttpRequest request = HttpRequest.newBuilder()
                .uri(URI.create(baseUrl + "/chat/completions"))
                .timeout(Duration.ofSeconds(20))
                .header("Content-Type", "application/json")
                .header("Authorization", "Bearer " + strOr(cfg.get("api_key"), ""))
                .POST(HttpRequest.BodyPublishers.ofString(json.toJson(body), StandardCharsets.UTF_8))
                .build();
        HttpResponse<String> response = client.send(request, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
        if (response.statusCode() < 200 || response.statusCode() >= 300) {
            throw new IllegalStateException("AI request failed: " + response.statusCode());
        }
        JsonNode root = mapper.readTree(response.body());
        JsonNode choices = root.path("choices");
        if (!choices.isArray() || choices.size() == 0) throw new IllegalStateException("AI response missing choices");
        String content = choices.path(0).path("message").path("content").asText("");
        JsonNode payload = mapper.readTree(stripJsonFences(content));
        if (payload == null || !payload.isObject()) throw new IllegalArgumentException("AI response is not a JSON object");
        Map<String, Object> map = mapper.convertValue(payload, LinkedHashMap.class);
        return normalizeAiPayload(map, company);
    }

    /** Return the analysis dict; rule fallback on any AI failure. */
    public Map<String, Object> analyzeCompany(Company company) {
        Map<String, Object> cfg = appSettingsService.getAiConfig();
        if (appSettingsService.aiConfigured(cfg)) {
            try {
                return callAi(cfg, company);
            } catch (Exception e) {
                // Never surface provider errors (and never the key) to callers.
            }
        }
        return fallbackAnalysis(company);
    }
}
