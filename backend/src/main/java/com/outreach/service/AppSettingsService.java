package com.outreach.service;

import com.outreach.common.Helpers;
import com.outreach.common.JsonUtil;
import com.outreach.common.SecretCrypto;
import com.outreach.config.OutreachProperties;
import com.outreach.entity.AppSetting;
import com.outreach.mapper.AppSettingMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** Port of services/app_settings.py. Secrets encrypted with AES-GCM at rest. */
@Service
@RequiredArgsConstructor
public class AppSettingsService {
    public static final String SMTP_KEY = "smtp";
    public static final String AI_KEY = "ai";

    private final AppSettingMapper mapper;
    private final JsonUtil json;
    private final OutreachProperties props;
    private SecretCrypto crypto;

    private SecretCrypto crypto() {
        if (crypto == null) {
            String dataDir = props.getUploadDir() == null ? "./data" : new java.io.File(props.getUploadDir()).getParent();
            if (dataDir == null) dataDir = "./data";
            crypto = new SecretCrypto(props.getSecretKey(), dataDir);
        }
        return crypto;
    }

    private static int toInt(Object v, int def) {
        if (v == null) return def;
        if (v instanceof Number n) return n.intValue();
        try { return Integer.parseInt(String.valueOf(v).trim()); } catch (Exception e) { return def; }
    }

    private static String str(Object v) {
        return v == null ? "" : String.valueOf(v);
    }

    public Map<String, Object> defaultSmtp() {
        String security = str(props.getSmtp().getSecurity()).trim().toLowerCase();
        if (!"ssl".equals(security) && !"starttls".equals(security)) security = "ssl";
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("sender", str(props.getSmtp().getSender()));
        m.put("password", str(props.getSmtp().getPassword()));
        m.put("host", str(props.getSmtp().getHost()));
        m.put("port", toInt(props.getSmtp().getPort(), 465));
        m.put("security", security);
        m.put("from_name", str(props.getSmtp().getFromName()));
        m.put("daily_limit", 20);
        m.put("interval_seconds", 45);
        return m;
    }

    public Map<String, Object> defaultAi() {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("api_key", str(props.getAi().getApiKey()));
        m.put("base_url", str(props.getAi().getBaseUrl()));
        m.put("model", str(props.getAi().getModel()));
        return m;
    }

    private Map<String, Object> load(String key, Map<String, Object> defaults) {
        Map<String, Object> merged = new LinkedHashMap<>(defaults);
        AppSetting row = mapper.selectByKey(key);
        if (row != null && row.getValue() != null && !row.getValue().isEmpty()) {
            Map<String, Object> parsed = json.parseMap(row.getValue());
            if (!parsed.isEmpty()) {
                if (SMTP_KEY.equals(key) && parsed.containsKey("password")) {
                    parsed.put("password", crypto().decrypt(str(parsed.get("password"))));
                }
                if (AI_KEY.equals(key) && parsed.containsKey("api_key")) {
                    parsed.put("api_key", crypto().decrypt(str(parsed.get("api_key"))));
                }
                merged.putAll(parsed);
            }
        }
        return merged;
    }

    public Map<String, Object> normalizeEmailConfig(Map<String, Object> raw) {
        String security = str(raw.get("security")).trim().toLowerCase();
        if (!"ssl".equals(security) && !"starttls".equals(security)) security = "ssl";
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("sender", str(raw.get("sender")).trim());
        m.put("password", str(raw.get("password")));
        m.put("host", str(raw.get("host")).trim());
        m.put("port", toInt(raw.get("port"), 465));
        m.put("security", security);
        m.put("from_name", str(raw.get("from_name")).trim());
        m.put("daily_limit", toInt(raw.get("daily_limit"), 20));
        m.put("interval_seconds", toInt(raw.get("interval_seconds"), 45));
        return m;
    }

    public Map<String, Object> normalizeAiConfig(Map<String, Object> raw) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("api_key", str(raw.get("api_key")));
        m.put("base_url", str(raw.get("base_url")).trim());
        m.put("model", str(raw.get("model")).trim());
        return m;
    }

    public Map<String, Object> getEmailConfig() {
        return normalizeEmailConfig(load(SMTP_KEY, defaultSmtp()));
    }

    public Map<String, Object> getAiConfig() {
        return normalizeAiConfig(load(AI_KEY, defaultAi()));
    }

    public boolean smtpConfigured(Map<String, Object> cfg) {
        return !str(cfg.get("sender")).isEmpty() && !str(cfg.get("password")).isEmpty()
                && !str(cfg.get("host")).isEmpty() && toInt(cfg.get("port"), 0) > 0;
    }

    public boolean aiConfigured(Map<String, Object> cfg) {
        return !str(cfg.get("api_key")).isEmpty() && !str(cfg.get("base_url")).isEmpty()
                && !str(cfg.get("model")).isEmpty();
    }

    public Map<String, Object> smtpPublic(Map<String, Object> cfg) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("sender", str(cfg.get("sender")));
        m.put("host", str(cfg.get("host")));
        m.put("port", toInt(cfg.get("port"), 465));
        m.put("security", str(cfg.getOrDefault("security", "ssl")));
        m.put("from_name", str(cfg.get("from_name")));
        m.put("has_password", !str(cfg.get("password")).isEmpty());
        m.put("password_hint", crypto().mask(str(cfg.get("password"))));
        m.put("daily_limit", toInt(cfg.get("daily_limit"), 20));
        m.put("interval_seconds", toInt(cfg.get("interval_seconds"), 45));
        m.put("configured", smtpConfigured(cfg));
        return m;
    }

    public Map<String, Object> aiPublic(Map<String, Object> cfg) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("base_url", str(cfg.get("base_url")));
        m.put("model", str(cfg.get("model")));
        m.put("has_api_key", !str(cfg.get("api_key")).isEmpty());
        m.put("provider", "openai-compatible");
        return m;
    }

    private void upsert(String key, Map<String, Object> value) {
        Map<String, Object> stored = new LinkedHashMap<>(value);
        if (SMTP_KEY.equals(key) && stored.containsKey("password")) {
            stored.put("password", crypto().encrypt(str(stored.get("password"))));
        }
        if (AI_KEY.equals(key) && stored.containsKey("api_key")) {
            stored.put("api_key", crypto().encrypt(str(stored.get("api_key"))));
        }
        String text = json.toJson(stored);
        LocalDateTime now = LocalDateTime.now();
        AppSetting row = mapper.selectByKey(key);
        if (row == null) {
            AppSetting fresh = new AppSetting();
            fresh.setKey(key);
            fresh.setValue(text);
            fresh.setUpdatedAt(now);
            mapper.insert(fresh);
        } else {
            mapper.updateValue(key, text, now);
        }
    }

    public Map<String, Object> saveEmailConfig(Map<String, Object> updates) {
        Map<String, Object> cfg = getEmailConfig();
        for (String field : List.of("sender", "host", "port", "security", "from_name", "daily_limit", "interval_seconds")) {
            if (updates.containsKey(field) && updates.get(field) != null) cfg.put(field, updates.get(field));
        }
        Object password = updates.get("password");
        if (password != null && !str(password).trim().isEmpty()) cfg.put("password", str(password));
        cfg = normalizeEmailConfig(cfg);
        upsert(SMTP_KEY, cfg);
        return cfg;
    }

    public Map<String, Object> saveAiConfig(Map<String, Object> updates) {
        Map<String, Object> cfg = getAiConfig();
        for (String field : List.of("base_url", "model")) {
            if (updates.containsKey(field) && updates.get(field) != null) cfg.put(field, updates.get(field));
        }
        Object apiKey = updates.get("api_key");
        if (apiKey != null && !str(apiKey).trim().isEmpty()) cfg.put("api_key", str(apiKey));
        cfg = normalizeAiConfig(cfg);
        upsert(AI_KEY, cfg);
        return cfg;
    }

    public int seedAppSettings() {
        int created = 0;
        if (mapper.selectByKey(SMTP_KEY) == null) {
            Map<String, Object> smtp = defaultSmtp();
            if (Helpers.isValidEmail(String.valueOf(smtp.getOrDefault("sender", "")))) {
                upsert(SMTP_KEY, smtp);
                created++;
            } else if (!String.valueOf(smtp.get("sender")).isEmpty() || !String.valueOf(smtp.get("password")).isEmpty()) {
                upsert(SMTP_KEY, smtp);
                created++;
            } else {
                // still create the row with defaults so GET returns the seeded shape
                upsert(SMTP_KEY, smtp);
                created++;
            }
        }
        if (mapper.selectByKey(AI_KEY) == null) {
            upsert(AI_KEY, defaultAi());
            created++;
        }
        return created;
    }

    public int migratePlaintextSecrets() {
        int updated = 0;
        for (String key : List.of(SMTP_KEY, AI_KEY)) {
            AppSetting row = mapper.selectByKey(key);
            if (row == null || row.getValue() == null || row.getValue().isEmpty()) continue;
            Map<String, Object> parsed = json.parseMap(row.getValue());
            if (parsed.isEmpty()) continue;
            boolean changed = false;
            String field = SMTP_KEY.equals(key) ? "password" : "api_key";
            Object current = parsed.get(field);
            if (current != null && !str(current).isEmpty() && !crypto().isEncrypted(str(current))) {
                parsed.put(field, crypto().encrypt(str(current)));
                changed = true;
            }
            if (changed) {
                mapper.updateValue(key, json.toJson(parsed), LocalDateTime.now());
                updated++;
            }
        }
        return updated;
    }
}
