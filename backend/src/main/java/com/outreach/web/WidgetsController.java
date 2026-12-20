package com.outreach.web;

import com.outreach.common.ApiException;
import com.outreach.common.JsonUtil;
import com.outreach.common.PyTime;
import com.outreach.common.Resp;
import com.outreach.entity.Widget;
import com.outreach.mapper.WidgetMapper;
import com.outreach.service.WidgetCatalogService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.http.HttpStatus;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/widgets")
@RequiredArgsConstructor
public class WidgetsController {
    private final WidgetMapper widgetMapper;
    private final WidgetCatalogService catalogService;
    private final JsonUtil json;

    private Map<String, Object> payload(Widget w) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", w.getId());
        m.put("widget_type", w.getWidgetType());
        m.put("title", w.getTitle());
        m.put("subtitle", w.getSubtitle());
        Object cfg = json.parse(w.getConfig());
        m.put("config", cfg instanceof Map ? cfg : new LinkedHashMap<>());
        m.put("position", w.getPosition());
        m.put("span", w.getSpan());
        m.put("visible", w.getVisible() != null && w.getVisible() != 0);
        m.put("created_at", PyTime.format(w.getCreatedAt()));
        m.put("updated_at", PyTime.format(w.getUpdatedAt()));
        return m;
    }

    private Map<String, Object> listWidgets() {
        List<Map<String, Object>> items = new ArrayList<>();
        for (Widget w : widgetMapper.listOrdered()) items.add(payload(w));
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("items", items);
        return out;
    }

    @GetMapping("")
    public Map<String, Object> getWidgets() {
        return listWidgets();
    }

    @GetMapping("/catalog")
    public Map<String, Object> catalog() {
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("items", catalogService.catalog());
        return out;
    }

    @PostMapping("")
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Object> create(@RequestBody Map<String, Object> payload) {
        String type = payload.get("widget_type") == null ? "" : String.valueOf(payload.get("widget_type"));
        Map<String, Object> item = catalogService.byType().get(type);
        if (item == null) throw ApiException.badRequest("Unknown widget type: " + type);

        Integer maxPosition = widgetMapper.maxPosition();
        int position = maxPosition == null ? 0 : maxPosition + 1;

        String title = payload.get("title") == null ? "" : String.valueOf(payload.get("title")).trim();
        if (title.isEmpty()) title = String.valueOf(item.get("default_title"));

        Object configObj = payload.containsKey("config") && payload.get("config") != null
                ? payload.get("config") : item.get("default_config");
        Integer span = payload.get("span") instanceof Number n ? n.intValue() : null;
        if (span == null) span = ((Number) item.get("default_span")).intValue();
        else if (span != 3 && span != 4 && span != 6 && span != 8 && span != 12) {
            throw ApiException.unprocessable("span must be one of [3, 4, 6, 8, 12]");
        }

        LocalDateTime now = LocalDateTime.now();
        Widget w = new Widget();
        w.setWidgetType(type);
        w.setTitle(title);
        w.setSubtitle(null);
        w.setConfig(json.toJson(configObj));
        w.setPosition(position);
        w.setSpan(span);
        w.setVisible(1);
        w.setCreatedAt(now);
        w.setUpdatedAt(now);
        widgetMapper.insert(w);
        return payload(widgetMapper.selectById(w.getId()));
    }

    @PutMapping("/reorder")
    public Map<String, Object> reorder(@RequestBody Map<String, Object> payload) {
        List<Widget> all = widgetMapper.listOrdered();
        List<Integer> requested = new ArrayList<>();
        if (payload.get("ids") instanceof List<?> raw) {
            for (Object o : raw) {
                if (o instanceof Number n) requested.add(n.intValue());
            }
        }
        java.util.Set<Integer> requestedSet = new java.util.HashSet<>(requested);
        java.util.Set<Integer> existingSet = new java.util.HashSet<>();
        Map<Integer, Widget> byId = new LinkedHashMap<>();
        for (Widget w : all) { byId.put(w.getId(), w); existingSet.add(w.getId()); }
        if (requested.size() != requestedSet.size() || !requestedSet.equals(existingSet)) {
            throw ApiException.unprocessable(
                    "Widget ids must be a permutation of all existing widget ids (no duplicates, unknown ids, or omissions)");
        }
        LocalDateTime now = LocalDateTime.now();
        for (int i = 0; i < requested.size(); i++) {
            widgetMapper.updatePosition(requested.get(i), i, now);
        }
        return listWidgets();
    }

    @PutMapping("/{widgetId}")
    public Map<String, Object> update(@PathVariable int widgetId, @RequestBody Map<String, Object> payload) {
        Widget w = widgetMapper.selectById(widgetId);
        if (w == null) throw ApiException.notFound("Widget not found");
        Map<String, Object> fields = new LinkedHashMap<>();
        if (payload.containsKey("title") && payload.get("title") != null) fields.put("title", String.valueOf(payload.get("title")));
        if (payload.containsKey("subtitle") && payload.get("subtitle") != null) fields.put("subtitle", String.valueOf(payload.get("subtitle")));
        if (payload.containsKey("span") && payload.get("span") != null) {
            int span = ((Number) payload.get("span")).intValue();
            if (span != 3 && span != 4 && span != 6 && span != 8 && span != 12) {
                throw ApiException.unprocessable("span must be one of [3, 4, 6, 8, 12]");
            }
            fields.put("span", span);
        }
        if (payload.containsKey("config")) {
            Object cfg = payload.get("config");
            fields.put("config", json.toJson(cfg == null ? new LinkedHashMap<>() : cfg));
        }
        if (payload.containsKey("visible") && payload.get("visible") != null) {
            fields.put("visible", Boolean.parseBoolean(String.valueOf(payload.get("visible"))) ? 1 : 0);
        }
        fields.put("updated_at", LocalDateTime.now());
        widgetMapper.updateSelective(widgetId, fields);
        return payload(widgetMapper.selectById(widgetId));
    }

    @DeleteMapping("/{widgetId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable int widgetId) {
        Widget w = widgetMapper.selectById(widgetId);
        if (w == null) throw ApiException.notFound("Widget not found");
        widgetMapper.deleteById(widgetId);
        List<Widget> remaining = widgetMapper.listOrdered();
        LocalDateTime now = LocalDateTime.now();
        for (int i = 0; i < remaining.size(); i++) {
            if (remaining.get(i).getPosition() == null || remaining.get(i).getPosition() != i) {
                widgetMapper.updatePosition(remaining.get(i).getId(), i, now);
            }
        }
    }
}
