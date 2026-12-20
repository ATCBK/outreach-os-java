package com.outreach.service;

import com.outreach.common.JsonUtil;
import com.outreach.config.OutreachProperties;
import com.outreach.entity.Widget;
import com.outreach.mapper.WidgetMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class WidgetCatalogService {
    private final JsonUtil json;
    private final WidgetMapper widgetMapper;
    private final OutreachProperties props;

    private List<Map<String, Object>> catalog;
    private Map<String, Map<String, Object>> byType;
    private List<Map<String, Object>> defaults;

    @SuppressWarnings("unchecked")
    private synchronized void load() {
        if (catalog != null) return;
        try {
            String text = new String(new ClassPathResource("widget_catalog.json").getInputStream().readAllBytes(), java.nio.charset.StandardCharsets.UTF_8);
            Map<String, Object> root = json.parseMap(text);
            catalog = (List<Map<String, Object>>) (List<?>) root.getOrDefault("catalog", new ArrayList<>());
            defaults = (List<Map<String, Object>>) (List<?>) root.getOrDefault("defaults", new ArrayList<>());
            byType = new LinkedHashMap<>();
            for (Map<String, Object> item : catalog) byType.put(String.valueOf(item.get("type")), item);
        } catch (Exception e) {
            throw new IllegalStateException("widget catalog load failed", e);
        }
    }

    public List<Map<String, Object>> catalog() {
        load();
        return catalog;
    }

    public Map<String, Map<String, Object>> byType() {
        load();
        return byType;
    }

    public List<Map<String, Object>> defaultWidgets() {
        load();
        return defaults;
    }

    public int seedWidgets() {
        load();
        if (widgetMapper.listOrdered().size() > 0) return 0;
        int created = 0;
        LocalDateTime now = LocalDateTime.now();
        int position = 0;
        for (Map<String, Object> def : defaults) {
            String type = String.valueOf(def.get("type"));
            Map<String, Object> item = byType.get(type);
            if (item == null) continue;
            Widget w = new Widget();
            w.setWidgetType(type);
            w.setTitle(String.valueOf(item.get("default_title")));
            w.setConfig(json.toJson(item.get("default_config")));
            w.setPosition(position++);
            w.setSpan(((Number) def.get("span")).intValue());
            w.setVisible(1);
            w.setCreatedAt(now);
            w.setUpdatedAt(now);
            widgetMapper.insert(w);
            created++;
        }
        return created;
    }
}
