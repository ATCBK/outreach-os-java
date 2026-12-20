package com.outreach.service;

import com.outreach.entity.EmailRecord;
import com.outreach.entity.EmailTemplate;
import com.outreach.mapper.EmailRecordMapper;
import com.outreach.mapper.EmailTemplateMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** Port of api/templates.py helpers: success_rate + bulk_ready. */
@Service
@RequiredArgsConstructor
public class TemplateService {
    public static final List<String> SENT_STATUSES = List.of("sent", "replied", "interview");
    public static final List<String> REPLIED_STATUSES = List.of("replied", "interview");

    private final EmailTemplateMapper templateMapper;
    private final EmailRecordMapper recordMapper;

    public static boolean isFollowUpTemplate(EmailTemplate t) {
        if (t == null) return false;
        String type = t.getTemplateType() == null ? "initial" : t.getTemplateType();
        if ("follow_up".equals(type)) return true;
        return t.getTemplateType() == null && t.getStrategyType() == null;
    }

    public int successRate(EmailTemplate t) {
        if (isFollowUpTemplate(t) || t.getStrategyType() == null) return 0;
        long total = recordMapper.countByTemplateAndStatuses(t.getId(), SENT_STATUSES);
        if (total == 0) return 0;
        long replied = recordMapper.countRepliedByTemplate(t.getId(), SENT_STATUSES, REPLIED_STATUSES);
        int rate = (int) Math.round(replied * 100.0 / total);
        return Math.min(rate, 100);
    }

    public void clearTemplateRefs(int templateId) {
        recordMapper.clearTemplateRefs(templateId);
    }

    public boolean bulkReady(EmailTemplate t) {
        return !isFollowUpTemplate(t) && EmailGeneratorService.isBulkReady(t.getSubjectTemplate(), t.getBodyTemplate());
    }

    public Map<String, Object> detailPayload(EmailTemplate t) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", t.getId());
        m.put("name", t.getName());
        m.put("description", t.getDescription());
        m.put("strategy_type", t.getStrategyType());
        m.put("template_type", t.getTemplateType() == null ? "initial" : t.getTemplateType());
        m.put("subject_template", t.getSubjectTemplate());
        m.put("body_template", t.getBodyTemplate());
        m.put("variables", t.getVariables());
        m.put("usage_count", t.getUsageCount() == null ? 0 : t.getUsageCount());
        m.put("success_rate", successRate(t));
        m.put("is_active", t.getIsActive() != null && t.getIsActive() != 0);
        m.put("bulk_ready", bulkReady(t));
        m.put("created_at", com.outreach.common.PyTime.format(t.getCreatedAt()));
        m.put("updated_at", com.outreach.common.PyTime.format(t.getUpdatedAt()));
        return m;
    }

    public Map<String, Object> listPayload(EmailTemplate t) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", t.getId());
        m.put("name", t.getName());
        m.put("strategy_type", t.getStrategyType());
        m.put("template_type", t.getTemplateType() == null ? "initial" : t.getTemplateType());
        m.put("usage_count", t.getUsageCount() == null ? 0 : t.getUsageCount());
        m.put("success_rate", successRate(t));
        m.put("is_active", t.getIsActive() != null && t.getIsActive() != 0);
        m.put("bulk_ready", bulkReady(t));
        return m;
    }
}
