package com.outreach.web;

import com.outreach.common.ApiException;
import com.outreach.common.PyTime;
import com.outreach.entity.EmailTemplate;
import com.outreach.mapper.EmailTemplateMapper;
import com.outreach.service.EmailGeneratorService;
import com.outreach.service.TemplateService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/templates")
@RequiredArgsConstructor
public class TemplatesController {
    private final EmailTemplateMapper mapper;
    private final TemplateService templateService;
    private final EmailGeneratorService generatorService;
    private final TemplateService service;

    @PostMapping("")
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Object> create(@RequestBody Map<String, Object> payload) {
        String name = str(payload.get("name"));
        if (name.isEmpty()) throw ApiException.unprocessable("name: ensure this value has at least 1 characters");
        if (mapper.selectByName(name) != null) {
            throw ApiException.badRequest("Template with this name already exists");
        }
        String subject = str(payload.get("subject_template"));
        String body = str(payload.get("body_template"));
        if (subject.isEmpty() || body.isEmpty()) {
            throw ApiException.unprocessable("subject_template / body_template required");
        }
        String strategy = normStrategy(payload.get("strategy_type"));
        String templateType = payload.get("template_type") == null ? "initial" : String.valueOf(payload.get("template_type"));
        if (!"initial".equals(templateType) && !"follow_up".equals(templateType)) {
            throw ApiException.unprocessable("template_type must be initial or follow_up");
        }
        LocalDateTime now = LocalDateTime.now();
        EmailTemplate t = new EmailTemplate();
        t.setName(name);
        t.setDescription(payload.get("description") == null ? null : String.valueOf(payload.get("description")));
        t.setStrategyType(strategy);
        t.setTemplateType(templateType);
        t.setSubjectTemplate(subject);
        t.setBodyTemplate(body);
        t.setVariables(payload.get("variables") == null ? null : String.valueOf(payload.get("variables")));
        t.setUsageCount(0);
        t.setSuccessRate(0);
        t.setIsActive(payload.get("is_active") == null || Boolean.parseBoolean(String.valueOf(payload.get("is_active"))) ? 1 : 0);
        t.setCreatedAt(now);
        t.setUpdatedAt(now);
        mapper.insert(t);
        return templateService.detailPayload(mapper.selectById(t.getId()));
    }

    private static String str(Object v) { return v == null ? "" : String.valueOf(v); }

    private static String normStrategy(Object v) {
        if (v == null) return null;
        String s = String.valueOf(v).trim().toUpperCase();
        if (s.isEmpty()) return null;
        if (!List.of("A", "B", "C", "D", "E", "F").contains(s)) {
            throw ApiException.unprocessable("strategy_type must be one of A-F");
        }
        return s;
    }

    @GetMapping("")
    public List<Map<String, Object>> list(@RequestParam(required = false) String strategy_type,
                                          @RequestParam(required = false) Boolean is_active,
                                          @RequestParam(required = false) String template_type) {
        String strategy = strategy_type == null || strategy_type.isBlank() ? null : strategy_type.trim().toUpperCase();
        // Contract fix: callers that omit template_type expect the initial A–F
        // templates only (the compose / campaign dialogs index STRATEGY_META by
        // strategy_type, which is null for the follow-up template). Pass
        // template_type=all explicitly to list every template.
        String type = template_type;
        if (type == null || type.isBlank()) type = "initial";
        List<EmailTemplate> rows = mapper.listFiltered(strategy, is_active, type);
        List<Map<String, Object>> out = new ArrayList<>();
        for (EmailTemplate t : rows) out.add(templateService.listPayload(t));
        return out;
    }

    @GetMapping("/{templateId}")
    public Map<String, Object> get(@PathVariable int templateId) {
        EmailTemplate t = mapper.selectById(templateId);
        if (t == null) throw ApiException.notFound("Template not found");
        return templateService.detailPayload(t);
    }

    @PutMapping("/{templateId}")
    public Map<String, Object> update(@PathVariable int templateId, @RequestBody Map<String, Object> payload) {
        EmailTemplate t = mapper.selectById(templateId);
        if (t == null) throw ApiException.notFound("Template not found");
        Map<String, Object> fields = new java.util.LinkedHashMap<>();
        if (payload.get("name") != null) {
            String name = String.valueOf(payload.get("name"));
            if (!name.equals(t.getName()) && mapper.selectByName(name) != null) {
                throw ApiException.badRequest("Template with this name already exists");
            }
            fields.put("name", name);
        }
        if (payload.get("description") != null) fields.put("description", String.valueOf(payload.get("description")));
        if (payload.get("strategy_type") != null) fields.put("strategy_type", normStrategy(payload.get("strategy_type")));
        if (payload.get("template_type") != null) fields.put("template_type", String.valueOf(payload.get("template_type")));
        if (payload.get("subject_template") != null) fields.put("subject_template", String.valueOf(payload.get("subject_template")));
        if (payload.get("body_template") != null) fields.put("body_template", String.valueOf(payload.get("body_template")));
        if (payload.get("variables") != null) fields.put("variables", String.valueOf(payload.get("variables")));
        if (payload.get("is_active") != null) {
            fields.put("is_active", Boolean.parseBoolean(String.valueOf(payload.get("is_active"))) ? 1 : 0);
        }
        fields.put("updated_at", LocalDateTime.now());
        mapper.updateSelective(templateId, fields);
        return templateService.detailPayload(mapper.selectById(templateId));
    }

    @DeleteMapping("/{templateId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable int templateId) {
        EmailTemplate t = mapper.selectById(templateId);
        if (t == null) throw ApiException.notFound("Template not found");
        service.clearTemplateRefs(templateId);
        mapper.deleteById(templateId);
    }

    @PostMapping("/init-defaults")
    public Map<String, Object> initDefaults() {
        int existing = mapper.countAll();
        if (existing > 0) {
            Map<String, Object> out = new java.util.LinkedHashMap<>();
            out.put("message", "Templates already exist");
            out.put("count", existing);
            return out;
        }
        int created = 0;
        LocalDateTime now = LocalDateTime.now();
        for (Map<String, Object> def : generatorService.defaultTemplates()) {
            EmailTemplate t = new EmailTemplate();
            t.setName(String.valueOf(def.get("name")));
            t.setDescription((String) def.get("description"));
            t.setStrategyType((String) def.get("strategy_type"));
            t.setTemplateType("initial");
            t.setSubjectTemplate(String.valueOf(def.get("subject_template")));
            t.setBodyTemplate(String.valueOf(def.get("body_template")));
            t.setVariables((String) def.get("variables"));
            t.setUsageCount(0);
            t.setSuccessRate(0);
            t.setIsActive(1);
            t.setCreatedAt(now);
            t.setUpdatedAt(now);
            try { mapper.insert(t); created++; } catch (Exception ignored) { }
        }
        Map<String, Object> out = new java.util.LinkedHashMap<>();
        out.put("message", "Default templates initialized");
        out.put("count", created);
        return out;
    }

    @GetMapping("/strategy/{strategyType}")
    public List<Map<String, Object>> byStrategy(@PathVariable String strategyType) {
        String strategy = strategyType.trim().toUpperCase();
        List<EmailTemplate> rows = mapper.listFiltered(strategy, true, null);
        List<Map<String, Object>> out = new ArrayList<>();
        for (EmailTemplate t : rows) out.add(templateService.listPayload(t));
        return out;
    }
}
