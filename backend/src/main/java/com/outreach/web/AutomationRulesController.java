package com.outreach.web;

import com.outreach.common.ApiException;
import com.outreach.common.JsonUtil;
import com.outreach.common.PyTime;
import com.outreach.entity.AutomationRule;
import com.outreach.mapper.AutomationRuleMapper;
import com.outreach.service.AutomationRulesService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/automation-rules")
@RequiredArgsConstructor
public class AutomationRulesController {
    private final AutomationRulesService service;
    private final AutomationRuleMapper mapper;
    private final JsonUtil json;

    private Map<String, Object> payload(AutomationRule rule) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", rule.getId());
        m.put("rule_type", rule.getRuleType());
        m.put("scope", rule.getScope());
        m.put("config", json.parseMap(rule.getConfig()));
        m.put("enabled", rule.getEnabled() != null && rule.getEnabled() != 0);
        m.put("created_at", PyTime.format(rule.getCreatedAt()));
        m.put("updated_at", PyTime.format(rule.getUpdatedAt()));
        return m;
    }

    @GetMapping("")
    public Map<String, Object> list() {
        List<Map<String, Object>> rules = new ArrayList<>();
        for (AutomationRule r : mapper.listAll()) rules.add(payload(r));
        Map<String, Object> resolved = new LinkedHashMap<>();
        List<Map<String, Object>> snap = service.snapshot();
        for (String type : AutomationRulesService.RULE_TYPES) {
            resolved.put(type, service.resolve(snap, type, null));
        }
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("rules", rules);
        out.put("defaults", AutomationRulesService.allDefaults());
        out.put("resolved", resolved);
        return out;
    }

    @PutMapping("")
    public Map<String, Object> upsert(@RequestBody Map<String, Object> payload) {
        String ruleType = payload.get("rule_type") == null ? "" : String.valueOf(payload.get("rule_type"));
        String scope = service.validateScope(payload.get("scope") == null ? "global" : String.valueOf(payload.get("scope")));
        Map<String, Object> config = service.validate(ruleType, payload.getOrDefault("config", new LinkedHashMap<>()));
        boolean enabled = payload.get("enabled") == null || Boolean.parseBoolean(String.valueOf(payload.get("enabled")));
        AutomationRule rule = mapper.selectByTypeAndScope(ruleType, scope);
        LocalDateTime now = LocalDateTime.now();
        if (rule == null) {
            rule = new AutomationRule();
            rule.setRuleType(ruleType);
            rule.setScope(scope);
            rule.setConfig(json.toJson(config));
            rule.setEnabled(enabled ? 1 : 0);
            rule.setCreatedAt(now);
            rule.setUpdatedAt(now);
            mapper.insert(rule);
        } else {
            rule.setConfig(json.toJson(config));
            rule.setEnabled(enabled ? 1 : 0);
            rule.setUpdatedAt(now);
            mapper.updateById(rule);
        }
        service.invalidate();
        return payload(mapper.selectById(rule.getId()));
    }

    @DeleteMapping("/{ruleId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable int ruleId) {
        AutomationRule rule = mapper.selectById(ruleId);
        if (rule == null) throw ApiException.notFound("规则不存在");
        mapper.deleteById(ruleId);
        service.invalidate();
    }
}
