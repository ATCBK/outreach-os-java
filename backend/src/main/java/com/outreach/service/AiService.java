package com.outreach.service;

import com.fasterxml.jackson.core.type.TypeReference;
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
import java.util.Locale;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Port of services/ai_enhancer.py + services/ai_composer.py + the AI half of
 * services/resume_parser.py. Never leaks keys or provider error text to clients;
 * callers get fallbacks instead.
 */
@Service
@RequiredArgsConstructor
public class AiService {
    public static final Map<String, String> STRATEGY_NAMES = new LinkedHashMap<>();

    static {
        STRATEGY_NAMES.put("A", "直接展示实力（HR、招聘负责人）");
        STRATEGY_NAMES.put("B", "请教引路（CTO、创始人、研发总监）");
        STRATEGY_NAMES.put("C", "技术交流（资深工程师、Agent 架构师）");
        STRATEGY_NAMES.put("D", "先创造价值（AI 创业公司创始人、产品技术负责人）");
        STRATEGY_NAMES.put("E", "个性化建立联系（有公开文章/演讲的技术负责人）");
        STRATEGY_NAMES.put("F", "个人经历与职业建议（资深前辈、行业专家）");
    }

    private static final String ENHANCER_SYSTEM =
            "You are an expert email writing assistant for job seekers. Provide practical, actionable advice.";
    private static final String APP_SYSTEM =
            "You are an expert email writing assistant for job seekers. Provide practical, truthful advice; never invent experience.";
    private static final String RESUME_SYSTEM =
            "You are a resume parsing assistant. Extract information and return valid JSON only.";

    private static final Pattern JSON_OBJECT = Pattern.compile("\\{.*\\}", Pattern.DOTALL);
    private static final Pattern JSON_FENCE = Pattern.compile("^```(?:json)?\\s*|\\s*```$", Pattern.CASE_INSENSITIVE);

    private final JsonUtil json;
    private final OutreachProperties props;
    private final AppSettingsService appSettings;

    private volatile HttpClient httpClient;

    private HttpClient http() {
        if (httpClient == null) {
            synchronized (this) {
                if (httpClient == null) {
                    httpClient = HttpClient.newBuilder()
                            .connectTimeout(Duration.ofSeconds(20))
                            .build();
                }
            }
        }
        return httpClient;
    }

    private static String str(Object v) {
        return v == null ? "" : String.valueOf(v);
    }

    private static boolean notBlank(String s) {
        return s != null && !s.trim().isEmpty();
    }

    // ------------------------------------------------------------------
    // Provider helpers
    // ------------------------------------------------------------------

    public boolean isConfigured(Map<String, Object> cfg) {
        return cfg != null && notBlank(str(cfg.get("api_key")))
                && notBlank(str(cfg.get("base_url")))
                && notBlank(str(cfg.get("model")));
    }

    /** Display name for the AppSetting provider (ai_composer.app_provider_name). */
    public String appProviderName(Map<String, Object> cfg) {
        String fingerprint = (str(cfg.get("model")) + " " + str(cfg.get("base_url"))).toLowerCase(Locale.ROOT);
        return fingerprint.contains("deepseek") ? "deepseek" : "openai-compatible";
    }

    /** Return an env provider name whose API key is configured, else null. */
    public String availableProvider(String preferred) {
        String pref = notBlank(preferred) ? preferred : props.getAi().getDefaultProvider();
        String openaiKey = props.getAi().getOpenaiApiKey();
        String anthropicKey = props.getAi().getAnthropicApiKey();
        if ("openai".equals(pref) && notBlank(openaiKey)) return "openai";
        if ("anthropic".equals(pref) && notBlank(anthropicKey)) return "anthropic";
        if (notBlank(openaiKey)) return "openai";
        if (notBlank(anthropicKey)) return "anthropic";
        return null;
    }

    // ------------------------------------------------------------------
    // JSON fences
    // ------------------------------------------------------------------

    String stripJsonFences(String text) {
        String t = text == null ? "" : text.strip();
        if (t.startsWith("```")) {
            String[] lines = t.split("\\r?\\n", -1);
            List<String> list = new ArrayList<>();
            for (int i = 1; i < lines.length; i++) list.add(lines[i]);
            if (!list.isEmpty() && list.get(list.size() - 1).strip().startsWith("```")) {
                list.remove(list.size() - 1);
            }
            t = String.join("\n", list).strip();
        }
        return JSON_FENCE.matcher(t).replaceAll("").strip();
    }

    // ------------------------------------------------------------------
    // OpenAI-compatible AppSetting call (ai_composer._chat_json)
    // ------------------------------------------------------------------

    /** Synchronous OpenAI-compatible JSON call; throws on any failure. */
    public Map<String, Object> chatJson(Map<String, Object> cfg, String prompt, double timeoutSec) {
        String baseUrl = str(cfg.get("base_url")).trim();
        while (baseUrl.endsWith("/")) baseUrl = baseUrl.substring(0, baseUrl.length() - 1);
        String url = baseUrl + "/chat/completions";

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("model", cfg.get("model"));
        List<Map<String, Object>> messages = new ArrayList<>();
        Map<String, Object> sys = new LinkedHashMap<>();
        sys.put("role", "system");
        sys.put("content", APP_SYSTEM);
        messages.add(sys);
        Map<String, Object> user = new LinkedHashMap<>();
        user.put("role", "user");
        user.put("content", prompt);
        messages.add(user);
        body.put("messages", messages);
        Map<String, Object> fmt = new LinkedHashMap<>();
        fmt.put("type", "json_object");
        body.put("response_format", fmt);
        body.put("temperature", 0.7);

        Map<String, Object> response = postJson(url, str(cfg.get("api_key")), body, timeoutSec,
                Map.of("Authorization", "Bearer " + str(cfg.get("api_key"))));
        String content = extractOpenAiContent(response);
        Object parsed = parseJsonObjectOrThrow(stripJsonFences(content));
        if (!(parsed instanceof Map<?, ?>)) {
            throw new RuntimeException("AI response is not a JSON object");
        }
        @SuppressWarnings("unchecked")
        Map<String, Object> map = (Map<String, Object>) parsed;
        return map;
    }

    // ------------------------------------------------------------------
    // recommend-strategy
    // ------------------------------------------------------------------

    /** AppSetting path: returns {strategy, confidence, reason} or null to fall through. */
    public Map<String, Object> recommendStrategyWithConfig(Map<String, Object> cfg,
                                                           Map<String, Object> contactInfo,
                                                           Map<String, Object> resumeData) {
        if (!isConfigured(cfg)) return null;
        try {
            String prompt = buildStrategyPrompt(contactInfo, resumeData);
            Map<String, Object> payload = chatJson(cfg, prompt, 20.0);
            return normalizeRecommendation(payload, contactInfo);
        } catch (Exception e) {
            return null;
        }
    }

    /** Env-provider path; degrades to rule-based advice on any failure. */
    public Map<String, Object> recommendStrategy(Map<String, Object> contactInfo, Map<String, Object> resumeData) {
        String provider = availableProvider(props.getAi().getDefaultProvider());
        if (provider == null) return fallbackStrategy(contactInfo);
        String prompt = buildStrategyPrompt(contactInfo, resumeData);
        try {
            Map<String, Object> result;
            if ("openai".equals(provider)) {
                result = callOpenAiEnv(prompt, ENHANCER_SYSTEM, true, 0.7);
            } else if ("anthropic".equals(provider)) {
                result = callAnthropicEnv(prompt, false);
            } else {
                throw new RuntimeException("Unsupported AI provider: " + provider);
            }
            return normalizeRecommendation(result, contactInfo);
        } catch (Exception e) {
            return fallbackStrategy(contactInfo);
        }
    }

    public String buildStrategyPrompt(Map<String, Object> contactInfo, Map<String, Object> resumeData) {
        StringBuilder strategies = new StringBuilder();
        for (Map.Entry<String, String> e : STRATEGY_NAMES.entrySet()) {
            if (strategies.length() > 0) strategies.append("\n");
            strategies.append("- ").append(e.getKey()).append(": ").append(e.getValue());
        }
        String resumeText = (resumeData != null && !resumeData.isEmpty())
                ? prettyJson(resumeData) : "Not provided";
        return "You are advising a Chinese job seeker on cold-outreach email strategy.\n"
                + "Choose exactly one strategy from A–F:\n\n"
                + strategies + "\n\n"
                + "Rules: one version per person; never fabricate experience; D requires a real demo,\n"
                + "E requires having genuinely read the person's public content.\n\n"
                + "Contact Information:\n"
                + prettyJson(contactInfo) + "\n\n"
                + "My Background:\n"
                + resumeText + "\n\n"
                + "Respond with JSON containing:\n"
                + "- strategy: one of \"A\", \"B\", \"C\", \"D\", \"E\", \"F\"\n"
                + "- confidence: number between 0 and 1\n"
                + "- reason: short explanation in Chinese\n";
    }

    public Map<String, Object> normalizeRecommendation(Map<String, Object> result, Map<String, Object> contactInfo) {
        if (result == null) result = new LinkedHashMap<>();
        Object rawStrategy = truthy(result.get("strategy")) ? result.get("strategy") : result.get("strategy_type");
        String strategy = str(rawStrategy).strip().toUpperCase(Locale.ROOT);
        if (strategy.length() > 1) strategy = strategy.substring(0, 1);

        if (!STRATEGY_NAMES.containsKey(strategy)) {
            return fallbackStrategy(contactInfo);
        }

        double confidence;
        Object rawConf = result.containsKey("confidence") ? result.get("confidence") : Double.valueOf(0.7);
        try {
            if (rawConf == null) throw new NumberFormatException();
            confidence = rawConf instanceof Number n ? n.doubleValue() : Double.parseDouble(String.valueOf(rawConf).trim());
            if (confidence > 1) confidence = confidence / 100.0;
            confidence = Math.max(0.0, Math.min(1.0, confidence));
        } catch (Exception e) {
            confidence = 0.7;
        }

        Object rawReason = truthy(result.get("reason")) ? result.get("reason") : result.get("reasoning");
        String reason = rawReason instanceof String s ? s : "";
        if (rawReason != null && !(rawReason instanceof String)) {
            reason = "";
        }
        if (reason.strip().isEmpty()) {
            reason = "建议使用 " + strategy + " 型邮件：" + STRATEGY_NAMES.get(strategy) + "。";
        }

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("strategy", strategy);
        out.put("confidence", Math.round(confidence * 100.0) / 100.0);
        out.put("reason", reason.strip());
        return out;
    }

    private static boolean truthy(Object v) {
        if (v == null) return false;
        if (v instanceof String s) return !s.isEmpty();
        if (v instanceof Boolean b) return b;
        if (v instanceof Number n) return n.doubleValue() != 0;
        if (v instanceof List<?> l) return !l.isEmpty();
        if (v instanceof Map<?, ?> m) return !m.isEmpty();
        return true;
    }

    public Map<String, Object> fallbackStrategy(Map<String, Object> contactInfo) {
        if (contactInfo == null) contactInfo = new LinkedHashMap<>();
        String category = str(contactInfo.get("category")).trim().toLowerCase(Locale.ROOT);
        if (category.isEmpty()) category = "general";
        String title = str(contactInfo.get("title")).toLowerCase(Locale.ROOT);

        String[] leadershipKeywords = {"cto", "ceo", "创始人", "founder", "总监", "vp", "合伙人"};
        String[] engineerKeywords = {"架构师", "工程师", "agent", "技术专家", "研究员"};

        if ("recruiter".equals(category)) {
            return rec("A", 0.8, "招聘方/HR 更关注候选人背景与诉求，建议直接展示实力型（A）。");
        }
        if ("hiring_manager".equals(category)) {
            if (containsAny(title, leadershipKeywords)) {
                return rec("B", 0.75, "对方是技术负责人/创始人，建议以请教引路型（B）询问正确的招聘入口。");
            }
            return rec("A", 0.7, "招聘负责人适合直接展示实力型（A），快速说明经历与目标。");
        }
        if ("referral".equals(category)) {
            return rec("B", 0.75, "有内推/引荐关系，适合请教引路型（B），请对方指点流程与对接人。");
        }
        if (containsAny(title, engineerKeywords)) {
            return rec("C", 0.65, "对方是资深工程师/架构师，建议用具体技术问题开启交流（C）。");
        }
        return rec("E", 0.6, "普通技术联系人，建议基于对方公开内容做个性化建立联系（E）。");
    }

    private static Map<String, Object> rec(String strategy, double confidence, String reason) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("strategy", strategy);
        m.put("confidence", confidence);
        m.put("reason", reason);
        return m;
    }

    private static boolean containsAny(String haystack, String[] keywords) {
        for (String k : keywords) {
            if (haystack.contains(k)) return true;
        }
        return false;
    }

    // ------------------------------------------------------------------
    // enhance-email
    // ------------------------------------------------------------------

    /** AppSetting path: returns enhanced email dict or null to keep the template result. */
    public Map<String, Object> enhanceEmailWithConfig(Map<String, Object> cfg, String subject, String body,
                                                      Map<String, Object> contactInfo,
                                                      Map<String, Object> resumeData) {
        if (!isConfigured(cfg)) return null;
        try {
            String prompt = buildEnhancementPrompt(subject, body, contactInfo, resumeData);
            Map<String, Object> payload = chatJson(cfg, prompt, 20.0);
            Object enhancedSubject = payload.get("subject");
            Object enhancedBody = payload.get("body");
            if (!(enhancedSubject instanceof String s1) || s1.strip().isEmpty()) return null;
            if (!(enhancedBody instanceof String s2) || s2.strip().isEmpty()) return null;
            Object rawImprovements = payload.get("improvements");
            List<?> improvements = rawImprovements instanceof List<?> l ? l : new ArrayList<>();
            Map<String, Object> out = new LinkedHashMap<>();
            out.put("subject", s1.strip());
            out.put("body", s2.strip());
            out.put("improvements", improvements);
            out.put("provider", appProviderName(cfg));
            return out;
        } catch (Exception e) {
            return null;
        }
    }

    /** Env-provider path; never raises. */
    public Map<String, Object> enhanceEmail(String subject, String body, Map<String, Object> contactInfo,
                                            Map<String, Object> resumeData) {
        String provider = availableProvider(props.getAi().getDefaultProvider());
        if (provider == null) {
            return enhanceError(subject, body, "No AI provider configured");
        }
        String prompt = buildEnhancementPrompt(subject, body, contactInfo, resumeData);
        try {
            Map<String, Object> result;
            if ("openai".equals(provider)) {
                result = callOpenAiEnv(prompt, ENHANCER_SYSTEM, true, 0.7);
            } else if ("anthropic".equals(provider)) {
                result = callAnthropicEnv(prompt, false);
            } else {
                throw new RuntimeException("Unsupported AI provider: " + provider);
            }
            Map<String, Object> out = new LinkedHashMap<>();
            out.put("subject", result.containsKey("subject") ? result.get("subject") : subject);
            out.put("body", result.containsKey("body") ? result.get("body") : body);
            out.put("improvements", result.containsKey("improvements") ? result.get("improvements") : new ArrayList<>());
            out.put("provider", provider);
            return out;
        } catch (Exception e) {
            return enhanceError(subject, body, e.getMessage() == null ? e.getClass().getSimpleName() : e.getMessage());
        }
    }

    private static Map<String, Object> enhanceError(String subject, String body, String error) {
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("subject", subject);
        out.put("body", body);
        out.put("error", error);
        return out;
    }

    public String buildEnhancementPrompt(String subject, String body, Map<String, Object> contactInfo,
                                         Map<String, Object> resumeData) {
        Map<String, Object> ci = contactInfo == null ? new LinkedHashMap<>() : contactInfo;
        String contactLine = str(ci.get("name")) + " - " + str(ci.get("title")) + " at " + str(ci.get("company"));
        return "Improve the following email to make it more effective, natural, and personalized.\n\n"
                + "Contact: " + contactLine + "\n\n"
                + "Current Subject: " + (subject == null ? "" : subject) + "\n\n"
                + "Current Body:\n"
                + (body == null ? "" : body) + "\n\n"
                + "Guidelines:\n"
                + "1. Keep it concise and professional\n"
                + "2. Make it sound natural and authentic (not AI-generated)\n"
                + "3. Add specific personalization based on contact info\n"
                + "4. Maintain the core message but improve clarity and impact\n"
                + "5. Remove generic or cliché phrases\n"
                + "6. Never invent facts, projects or experiences\n\n"
                + "Respond with JSON containing:\n"
                + "- subject: improved subject line\n"
                + "- body: improved email body\n"
                + "- improvements: array of changes made\n";
    }

    // ------------------------------------------------------------------
    // check-naturalness
    // ------------------------------------------------------------------

    public static String buildNaturalnessPrompt(String emailBody) {
        return "Analyze the following email and provide feedback on its naturalness and authenticity.\n"
                + "Consider:\n"
                + "1. Does it sound too formal or robotic?\n"
                + "2. Are there any generic or cliché phrases?\n"
                + "3. Does it have a personal touch?\n"
                + "4. What specific improvements would make it more natural?\n\n"
                + "Email:\n"
                + (emailBody == null ? "" : emailBody) + "\n\n"
                + "Respond with JSON containing:\n"
                + "- naturalness_score: number (0-100)\n"
                + "- issues: array of identified issues\n"
                + "- suggestions: array of specific improvements\n";
    }

    /** Never raises: returns a fallback dictionary on missing config or failure. */
    public Map<String, Object> checkNaturalness(String emailBody) {
        String prompt = buildNaturalnessPrompt(emailBody);

        // Prefer AppSetting AI when configured; quietly fall through on failure.
        String appError = null;
        Map<String, Object> cfg = appSettings.getAiConfig();
        if (isConfigured(cfg)) {
            try {
                return chatJson(cfg, prompt, 20.0);
            } catch (Exception e) {
                appError = e.getMessage() == null ? e.getClass().getSimpleName() : e.getMessage();
            }
        }

        String provider = availableProvider(props.getAi().getDefaultProvider());
        if (provider == null) {
            Map<String, Object> out = new LinkedHashMap<>();
            out.put("naturalness_score", 50);
            if (appError != null) {
                out.put("issues", List.of("Analysis failed: " + appError));
                out.put("suggestions", List.of("Unable to analyze at this time"));
            } else {
                out.put("issues", List.of("No AI provider configured"));
                out.put("suggestions", List.of("配置 AI Key 后可获得自然度分析"));
            }
            return out;
        }
        try {
            if ("openai".equals(provider)) {
                return callOpenAiEnv(prompt, ENHANCER_SYSTEM, true, 0.7);
            } else if ("anthropic".equals(provider)) {
                return callAnthropicEnv(prompt, false);
            }
            throw new RuntimeException("Unsupported AI provider: " + provider);
        } catch (Exception e) {
            Map<String, Object> out = new LinkedHashMap<>();
            out.put("naturalness_score", 50);
            out.put("issues", List.of("Analysis failed: " + e.getMessage()));
            out.put("suggestions", List.of("Unable to analyze at this time"));
            return out;
        }
    }

    // ------------------------------------------------------------------
    // Resume AI parsing (resume_parser.parse_with_ai)
    // ------------------------------------------------------------------

    public static String buildExtractionPrompt(String text) {
        return "Please analyze the following resume text and extract structured information.\n"
                + "Return a JSON object with these fields:\n"
                + "- full_name: string\n"
                + "- email: string\n"
                + "- phone: string\n"
                + "- summary: string (professional summary)\n"
                + "- skills: array of strings\n"
                + "- experience: array of objects with {title, company, duration, description}\n"
                + "- education: array of objects with {degree, institution, year}\n\n"
                + "Resume text:\n"
                + text + "\n\n"
                + "Respond with ONLY valid JSON, no additional text.";
    }

    /** Never throws; returns {"error": ..., "fallback": true} on failure. */
    public Map<String, Object> parseResumeText(String text) {
        String provider = availableProvider(props.getAi().getDefaultProvider());
        if (provider == null) {
            Map<String, Object> out = new LinkedHashMap<>();
            out.put("error", "No AI provider configured");
            out.put("fallback", true);
            return out;
        }
        String prompt = buildExtractionPrompt(text);
        try {
            if ("openai".equals(provider)) {
                return callOpenAiEnv(prompt, RESUME_SYSTEM, true, 0.1);
            } else if ("anthropic".equals(provider)) {
                return callAnthropicEnv(prompt, true);
            }
            throw new RuntimeException("Unsupported AI provider: " + provider);
        } catch (Exception e) {
            Map<String, Object> out = new LinkedHashMap<>();
            out.put("error", "AI parsing failed: " + e.getMessage());
            out.put("fallback", true);
            return out;
        }
    }

    // ------------------------------------------------------------------
    // Env provider calls
    // ------------------------------------------------------------------

    public Map<String, Object> callEnvProvider(String prompt, boolean jsonMode) {
        String provider = availableProvider(props.getAi().getDefaultProvider());
        if (provider == null) throw new RuntimeException("No AI provider configured");
        if ("openai".equals(provider)) {
            return callOpenAiEnv(prompt, ENHANCER_SYSTEM, jsonMode, 0.7);
        }
        if ("anthropic".equals(provider)) {
            return callAnthropicEnv(prompt, false);
        }
        throw new RuntimeException("Unsupported AI provider: " + provider);
    }

    private Map<String, Object> callOpenAiEnv(String prompt, String system, boolean jsonMode, double temperature) {
        String apiKey = props.getAi().getOpenaiApiKey();
        if (!notBlank(apiKey)) throw new RuntimeException("OpenAI API key not configured");
        try {
            Map<String, Object> body = new LinkedHashMap<>();
            body.put("model", props.getAi().getOpenaiModel());
            List<Map<String, Object>> messages = new ArrayList<>();
            Map<String, Object> sys = new LinkedHashMap<>();
            sys.put("role", "system");
            sys.put("content", system);
            messages.add(sys);
            Map<String, Object> user = new LinkedHashMap<>();
            user.put("role", "user");
            user.put("content", prompt);
            messages.add(user);
            body.put("messages", messages);
            body.put("temperature", temperature);
            if (jsonMode) {
                Map<String, Object> fmt = new LinkedHashMap<>();
                fmt.put("type", "json_object");
                body.put("response_format", fmt);
            }
            Map<String, Object> response = postJson("https://api.openai.com/v1/chat/completions", apiKey, body,
                    props.getAi().getTimeout(), Map.of("Authorization", "Bearer " + apiKey));
            String content = extractOpenAiContent(response);
            if (jsonMode) {
                Object parsed = parseJsonObjectOrThrow(content);
                if (!(parsed instanceof Map<?, ?>)) throw new RuntimeException("AI response is not a JSON object");
                @SuppressWarnings("unchecked")
                Map<String, Object> map = (Map<String, Object>) parsed;
                return map;
            }
            Map<String, Object> out = new LinkedHashMap<>();
            out.put("response", content);
            return out;
        } catch (Exception e) {
            throw new RuntimeException("OpenAI API error: " + e.getMessage(), e);
        }
    }

    private Map<String, Object> callAnthropicEnv(String prompt, boolean requireJson) {
        String apiKey = props.getAi().getAnthropicApiKey();
        if (!notBlank(apiKey)) throw new RuntimeException("Anthropic API key not configured");
        try {
            Map<String, Object> body = new LinkedHashMap<>();
            body.put("model", props.getAi().getAnthropicModel());
            body.put("max_tokens", 2000);
            List<Map<String, Object>> messages = new ArrayList<>();
            Map<String, Object> user = new LinkedHashMap<>();
            user.put("role", "user");
            user.put("content", prompt);
            messages.add(user);
            body.put("messages", messages);

            Map<String, String> headers = new LinkedHashMap<>();
            headers.put("x-api-key", apiKey);
            headers.put("anthropic-version", "2023-06-01");
            Map<String, Object> response = postJson("https://api.anthropic.com/v1/messages", apiKey, body,
                    props.getAi().getTimeout(), headers);

            String content = "";
            Object contentObj = response.get("content");
            if (contentObj instanceof List<?> list && !list.isEmpty() && list.get(0) instanceof Map<?, ?> first) {
                content = str(first.get("text"));
            }
            Matcher m = JSON_OBJECT.matcher(content);
            if (m.find()) {
                Object parsed = parseJsonObjectOrThrow(m.group(0));
                if (parsed instanceof Map<?, ?>) {
                    @SuppressWarnings("unchecked")
                    Map<String, Object> map = (Map<String, Object>) parsed;
                    return map;
                }
            }
            if (requireJson) throw new RuntimeException("No JSON found in response");
            Map<String, Object> out = new LinkedHashMap<>();
            out.put("response", content);
            return out;
        } catch (Exception e) {
            throw new RuntimeException("Anthropic API error: " + e.getMessage(), e);
        }
    }

    // ------------------------------------------------------------------
    // HTTP / JSON helpers
    // ------------------------------------------------------------------

    private Map<String, Object> postJson(String url, String apiKey, Map<String, Object> body,
                                         double timeoutSec, Map<String, String> headers) {
        try {
            String payload = json.toJson(body);
            HttpRequest.Builder builder = HttpRequest.newBuilder()
                    .uri(URI.create(url))
                    .timeout(Duration.ofMillis(Math.max(1000L, (long) (timeoutSec * 1000))))
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(payload, StandardCharsets.UTF_8));
            for (Map.Entry<String, String> e : headers.entrySet()) {
                builder.header(e.getKey(), e.getValue());
            }
            HttpResponse<String> response = http().send(builder.build(), HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
            int status = response.statusCode();
            if (status < 200 || status >= 300) {
                throw new RuntimeException("HTTP " + status + ": " + truncate(response.body(), 300));
            }
            Object parsed = json.mapper().readValue(response.body(), new TypeReference<LinkedHashMap<String, Object>>() {});
            if (!(parsed instanceof Map<?, ?>)) throw new RuntimeException("Invalid JSON response");
            @SuppressWarnings("unchecked")
            Map<String, Object> map = (Map<String, Object>) parsed;
            return map;
        } catch (RuntimeException e) {
            throw e;
        } catch (Exception e) {
            throw new RuntimeException(e.getMessage() == null ? e.getClass().getSimpleName() : e.getMessage(), e);
        }
    }

    private static String extractOpenAiContent(Map<String, Object> response) {
        Object choices = response.get("choices");
        if (choices instanceof List<?> list && !list.isEmpty() && list.get(0) instanceof Map<?, ?> first) {
            Object message = first.get("message");
            if (message instanceof Map<?, ?> msg) {
                return str(msg.get("content"));
            }
        }
        throw new RuntimeException("Malformed AI response: missing choices[0].message.content");
    }

    private Object parseJsonObjectOrThrow(String text) {
        try {
            return json.mapper().readValue(text, Object.class);
        } catch (Exception e) {
            throw new RuntimeException("Invalid JSON from AI: " + e.getMessage());
        }
    }

    private String prettyJson(Object value) {
        try {
            return json.mapper().writerWithDefaultPrettyPrinter().writeValueAsString(value);
        } catch (Exception e) {
            return json.toJson(value);
        }
    }

    private static String truncate(String s, int max) {
        if (s == null) return "";
        return s.length() <= max ? s : s.substring(0, max);
    }
}
