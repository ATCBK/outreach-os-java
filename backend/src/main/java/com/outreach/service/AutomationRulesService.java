package com.outreach.service;

import com.outreach.common.ApiException;
import com.outreach.common.JsonUtil;
import com.outreach.entity.AutomationRule;
import com.outreach.mapper.AutomationRuleMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.time.DayOfWeek;
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;

/** Port of services/automation_rules.py + api validation helpers. */
@Service
@RequiredArgsConstructor
public class AutomationRulesService {
    public static final List<String> RULE_TYPES = List.of("follow_up", "send_window", "daily_limit", "significance");

    private final AutomationRuleMapper mapper;
    private final JsonUtil json;

    private volatile Object cacheKey;
    private volatile List<Map<String, Object>> cacheRules;

    public static Map<String, Object> defaultsFor(String ruleType) {
        Map<String, Object> m = new LinkedHashMap<>();
        switch (ruleType) {
            case "follow_up" -> {
                m.put("delay_days", 30);
                m.put("count_mode", "natural");
                m.put("max_follow_ups", 1);
                m.put("template_id", null);
                m.put("enabled", true);
            }
            case "send_window" -> {
                m.put("start", "09:00");
                m.put("end", "18:00");
                m.put("weekdays_only", true);
                m.put("enabled", true);
            }
            case "daily_limit" -> {
                m.put("daily_limit", 20);
                m.put("enabled", true);
            }
            case "significance" -> m.put("alpha", 0.05);
            default -> { }
        }
        return m;
    }

    public static Map<String, Object> allDefaults() {
        Map<String, Object> out = new LinkedHashMap<>();
        for (String type : RULE_TYPES) out.put(type, defaultsFor(type));
        return out;
    }

    public void invalidate() {
        cacheKey = null;
        cacheRules = null;
    }

    public List<Map<String, Object>> snapshot() {
        List<AutomationRule> rows;
        try {
            rows = mapper.listAll();
        } catch (Exception e) {
            return List.of();
        }
        LocalDateTime maxUpdated = null;
        for (AutomationRule r : rows) {
            if (r.getUpdatedAt() != null && (maxUpdated == null || r.getUpdatedAt().isAfter(maxUpdated))) {
                maxUpdated = r.getUpdatedAt();
            }
        }
        String key = rows.size() + ":" + (maxUpdated == null ? "" : maxUpdated.toString());
        if (key.equals(cacheKey) && cacheRules != null) return cacheRules;
        List<Map<String, Object>> items = new ArrayList<>();
        for (AutomationRule row : rows) {
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("id", row.getId());
            item.put("rule_type", row.getRuleType());
            item.put("scope", row.getScope() == null ? "global" : row.getScope());
            item.put("config", new LinkedHashMap<>(json.parseMap(row.getConfig())));
            item.put("enabled", row.getEnabled() != null && row.getEnabled() != 0);
            items.add(item);
        }
        cacheKey = key;
        cacheRules = items;
        return items;
    }

    @SuppressWarnings("unchecked")
    public Map<String, Object> resolve(List<Map<String, Object>> rules, String ruleType, Integer campaignId) {
        Map<String, Object> cfg = new LinkedHashMap<>(defaultsFor(ruleType));
        for (Map<String, Object> rule : rules) {
            if (!ruleType.equals(rule.get("rule_type"))) continue;
            if ("global".equals(rule.get("scope"))) {
                cfg.putAll((Map<String, Object>) rule.get("config"));
            }
        }
        if (campaignId != null) {
            String scope = "campaign:" + campaignId;
            for (Map<String, Object> rule : rules) {
                if (ruleType.equals(rule.get("rule_type")) && scope.equals(rule.get("scope"))) {
                    cfg.putAll((Map<String, Object>) rule.get("config"));
                }
            }
        }
        return cfg;
    }

    public Map<String, Object> resolveFor(String ruleType, Integer campaignId) {
        return resolve(snapshot(), ruleType, campaignId);
    }

    private static final Pattern HHMM = Pattern.compile("^([01]\\d|2[0-3]):([0-5]\\d)$");

    public static boolean validHhmm(Object value) {
        return value instanceof String s && HHMM.matcher(s.trim()).matches();
    }

    public static int parseHhmm(Object value, String fallback) {
        try {
            String text = String.valueOf(value).trim();
            String[] parts = text.split(":");
            int h = Integer.parseInt(parts[0]);
            int m = Integer.parseInt(parts[1]);
            if (h >= 0 && h <= 24 && m >= 0 && m <= 59) return h * 60 + m;
        } catch (Exception ignored) { }
        String[] parts = fallback.split(":");
        return Integer.parseInt(parts[0]) * 60 + Integer.parseInt(parts[1]);
    }

    public static boolean inWindow(Map<String, Object> cfg, LocalDateTime now) {
        if (now == null) now = LocalDateTime.now();
        Object enabled = cfg.get("enabled");
        if (enabled != null && !toBool(enabled)) return true;
        Object wo = cfg.get("weekdays_only");
        boolean weekdaysOnly = wo == null || toBool(wo);
        DayOfWeek dow = now.getDayOfWeek();
        if (weekdaysOnly && (dow == DayOfWeek.SATURDAY || dow == DayOfWeek.SUNDAY)) return false;
        int start = parseHhmm(cfg.get("start"), "09:00");
        int end = parseHhmm(cfg.get("end"), "18:00");
        int current = now.getHour() * 60 + now.getMinute();
        if (start == end) return true;
        if (start < end) return start <= current && current < end;
        return current >= start || current < end;
    }

    public static long businessDaysBetween(LocalDateTime start, LocalDateTime end) {
        if (!end.isAfter(start)) return 0;
        long days = 0;
        LocalDate cursor = start.toLocalDate();
        LocalDate endDate = end.toLocalDate();
        while (cursor.isBefore(endDate)) {
            cursor = cursor.plusDays(1);
            if (cursor.getDayOfWeek() != DayOfWeek.SATURDAY && cursor.getDayOfWeek() != DayOfWeek.SUNDAY) days++;
        }
        return days;
    }

    public static boolean followUpReady(com.outreach.entity.EmailRecord record, Map<String, Object> cfg, LocalDateTime now) {
        Object enabled = cfg.get("enabled");
        if (enabled != null && !toBool(enabled)) return false;
        if (record.getIsFollowUp() != null && record.getIsFollowUp() != 0) return false;
        if (record.getFollowedUpAt() != null) return false;
        LocalDateTime sentAt = record.getSentAt();
        if (sentAt == null) return false;
        if (now == null) now = LocalDateTime.now();
        int delay = toInt(cfg.get("delay_days"), 30);
        if ("business".equals(String.valueOf(cfg.get("count_mode")))) {
            return businessDaysBetween(sentAt, now) >= delay;
        }
        return !sentAt.plusDays(delay).isAfter(now);
    }

    public static boolean toBool(Object v) {
        if (v == null) return false;
        if (v instanceof Boolean b) return b;
        if (v instanceof Number n) return n.intValue() != 0;
        return Boolean.parseBoolean(String.valueOf(v));
    }

    public static int toInt(Object v, int def) {
        if (v == null) return def;
        if (v instanceof Number n) return n.intValue();
        try { return Integer.parseInt(String.valueOf(v).trim()); } catch (Exception e) { return def; }
    }

    public static double toDouble(Object v, double def) {
        if (v == null) return def;
        if (v instanceof Number n) return n.doubleValue();
        try { return Double.parseDouble(String.valueOf(v).trim()); } catch (Exception e) { return def; }
    }

    public int seedDefaults() {
        List<String> existing = mapper.listGlobalRuleTypes();
        int created = 0;
        LocalDateTime now = LocalDateTime.now();
        for (String type : RULE_TYPES) {
            if (existing.contains(type)) continue;
            AutomationRule rule = new AutomationRule();
            rule.setRuleType(type);
            rule.setScope("global");
            rule.setConfig(json.toJson(defaultsFor(type)));
            rule.setEnabled(1);
            rule.setCreatedAt(now);
            rule.setUpdatedAt(now);
            mapper.insert(rule);
            created++;
        }
        if (created > 0) invalidate();
        return created;
    }

    /** Validate/normalize one rule config; throws ApiException(400) like the Python API. */
    @SuppressWarnings("unchecked")
    public Map<String, Object> validate(String ruleType, Object rawConfig) {
        if (!RULE_TYPES.contains(ruleType)) {
            throw ApiException.badRequest("未知规则类型：" + ruleType);
        }
        if (!(rawConfig instanceof Map)) {
            throw ApiException.badRequest("config 必须是对象");
        }
        Map<String, Object> merged = new LinkedHashMap<>(defaultsFor(ruleType));
        merged.putAll((Map<String, Object>) rawConfig);
        try {
            switch (ruleType) {
                case "follow_up" -> {
                    int delay = toInt(merged.get("delay_days"), 0);
                    int max = toInt(merged.get("max_follow_ups"), 0);
                    merged.put("delay_days", delay);
                    merged.put("max_follow_ups", max);
                    if (delay < 1) throw new IllegalArgumentException("delay_days 必须 ≥ 1");
                    if (max < 0) throw new IllegalArgumentException("max_follow_ups 不能为负数");
                    Object cm = merged.get("count_mode");
                    if (!"natural".equals(cm) && !"business".equals(cm)) {
                        throw new IllegalArgumentException("count_mode 必须是 natural 或 business");
                    }
                }
                case "send_window" -> {
                    if (!(validHhmm(merged.get("start")) && validHhmm(merged.get("end")))) {
                        throw new IllegalArgumentException("start / end 必须是 HH:MM（00:00–23:59）");
                    }
                    int start = parseHhmm(merged.get("start"), "09:00");
                    int end = parseHhmm(merged.get("end"), "18:00");
                    if (start >= end) throw new IllegalArgumentException("开始时间必须早于结束时间");
                    merged.put("weekdays_only", merged.get("weekdays_only") == null || toBool(merged.get("weekdays_only")));
                }
                case "daily_limit" -> {
                    int limit = toInt(merged.get("daily_limit"), 0);
                    if (limit < 1) throw new IllegalArgumentException("daily_limit 必须 ≥ 1");
                    merged.put("daily_limit", limit);
                }
                case "significance" -> {
                    double alpha = toDouble(merged.get("alpha"), 0.05);
                    if (!(alpha > 0 && alpha < 1)) throw new IllegalArgumentException("alpha 必须在 (0, 1) 之间");
                    merged.put("alpha", alpha);
                }
                default -> { }
            }
        } catch (IllegalArgumentException ex) {
            throw ApiException.badRequest(ex.getMessage());
        }
        return merged;
    }

    public String validateScope(String scope) {
        String s = scope == null ? "global" : scope.trim();
        if ("global".equals(s)) return s;
        if (s.startsWith("campaign:") && s.split(":", 2)[1].matches("\\d+")) return s;
        throw ApiException.badRequest("scope 只能是 global 或 campaign:<id>");
    }
}
