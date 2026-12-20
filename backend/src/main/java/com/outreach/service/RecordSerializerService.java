package com.outreach.service;

import com.outreach.common.PyTime;
import com.outreach.entity.Contact;
import com.outreach.entity.EmailRecord;
import com.outreach.entity.EmailTemplate;
import com.outreach.mapper.ContactMapper;
import com.outreach.mapper.EmailRecordMapper;
import com.outreach.mapper.EmailTemplateMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** Port of services/record_serializer.py + utils.is_follow_up_due. */
@Service
@RequiredArgsConstructor
public class RecordSerializerService {
    private final ContactMapper contactMapper;
    private final EmailTemplateMapper templateMapper;
    private final EmailRecordMapper recordMapper;

    public static boolean isFollowUpDue(EmailRecord record, LocalDateTime now, int days) {
        if (!"sent".equals(record.statusValue())) return false;
        if (record.getFollowedUpAt() != null) return false;
        if (record.getSentAt() == null) return false;
        if (now == null) now = LocalDateTime.now();
        return !record.getSentAt().isAfter(now.minusDays(days));
    }

    public Contact contactOf(Integer id) {
        return id == null ? null : contactMapper.selectById(id);
    }

    public EmailTemplate templateOf(Integer id) {
        return id == null ? null : templateMapper.selectById(id);
    }

    /** Full record item shape used by list endpoints (status lowercase). */
    public Map<String, Object> item(EmailRecord r, Contact c, EmailTemplate t, LocalDateTime now, int followUpDays) {
        if (now == null) now = LocalDateTime.now();
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", r.getId());
        m.put("contact_id", r.getContactId());
        m.put("campaign_id", r.getCampaignId());
        m.put("template_id", r.getTemplateId());
        m.put("resume_id", r.getResumeId());
        m.put("contact_name", c == null ? null : c.getName());
        m.put("contact_company", c == null ? null : c.getCompany());
        m.put("contact_email", c == null ? null : c.getEmail());
        m.put("contact_title", c == null ? null : c.getTitle());
        m.put("template_name", t == null ? null : t.getName());
        m.put("template_strategy", t == null ? null : (t.getStrategyType() == null ? null : t.getStrategyType().toUpperCase()));
        m.put("template_type", t == null ? null : (t.getTemplateType() == null ? "initial" : t.getTemplateType()));
        m.put("subject", r.getSubject());
        m.put("body", r.getBody());
        m.put("status", r.statusValue());
        m.put("ai_enhanced", r.getAiEnhanced() != null && r.getAiEnhanced() != 0);
        m.put("ai_provider", r.getAiProvider());
        m.put("ai_model", r.getAiModel());
        m.put("sent_at", PyTime.format(r.getSentAt()));
        m.put("reply_received_at", PyTime.format(r.getReplyReceivedAt()));
        m.put("followed_up_at", PyTime.format(r.getFollowedUpAt()));
        m.put("delivery_checked_at", PyTime.format(r.getDeliveryCheckedAt()));
        m.put("reply_checked_at", PyTime.format(r.getReplyCheckedAt()));
        m.put("send_error", r.getSendError());
        m.put("notes", r.getNotes());
        m.put("feedback_score", r.getFeedbackScore());
        m.put("is_follow_up", r.getIsFollowUp() != null && r.getIsFollowUp() != 0);
        m.put("parent_record_id", r.getParentRecordId());
        m.put("source", r.getSource());
        m.put("is_demo", r.getIsDemo() != null && r.getIsDemo() != 0);
        m.put("created_at", PyTime.format(r.getCreatedAt()));
        m.put("updated_at", PyTime.format(r.getUpdatedAt()));
        m.put("follow_up_due", isFollowUpDue(r, now, followUpDays));
        m.putAll(EmailStatusService.views(r.getStatus()));
        return m;
    }

    public Map<String, Object> item(EmailRecord r) {
        Contact c = contactOf(r.getContactId());
        EmailTemplate t = templateOf(r.getTemplateId());
        int days = followUpDelayDays();
        return item(r, c, t, LocalDateTime.now(), days);
    }

    public int followUpDelayDays() {
        return 30;
    }

    public List<Map<String, Object>> serializeMany(List<EmailRecord> records, int followUpDays) {
        List<Map<String, Object>> out = new ArrayList<>();
        LocalDateTime now = LocalDateTime.now();
        for (EmailRecord r : records) {
            out.add(item(r, contactOf(r.getContactId()), templateOf(r.getTemplateId()), now, followUpDays));
        }
        return out;
    }

    /** Short list item used by dashboard snapshot. */
    public Map<String, Object> snapshotItem(EmailRecord r, Contact c, LocalDateTime now) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", r.getId());
        m.put("contact_id", r.getContactId());
        m.put("contact_name", c == null ? null : c.getName());
        m.put("contact_company", c == null ? null : c.getCompany());
        m.put("subject", r.getSubject());
        m.put("status", r.statusValue());
        m.put("created_at", PyTime.format(r.getCreatedAt()));
        m.put("sent_at", PyTime.format(r.getSentAt()));
        m.put("followed_up_at", PyTime.format(r.getFollowedUpAt()));
        m.put("follow_up_due", isFollowUpDue(r, now, 5));
        return m;
    }

    public Map<String, Object> recordResponse(EmailRecord r) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("contact_id", r.getContactId());
        m.put("template_id", r.getTemplateId());
        m.put("resume_id", r.getResumeId());
        m.put("subject", r.getSubject());
        m.put("body", r.getBody());
        m.put("notes", r.getNotes());
        m.put("id", r.getId());
        m.put("campaign_id", r.getCampaignId());
        m.put("status", r.statusValue());
        m.put("ai_enhanced", r.getAiEnhanced() != null && r.getAiEnhanced() != 0);
        m.put("ai_provider", r.getAiProvider());
        m.put("ai_model", r.getAiModel());
        m.put("sent_at", PyTime.format(r.getSentAt()));
        m.put("reply_received_at", PyTime.format(r.getReplyReceivedAt()));
        m.put("followed_up_at", PyTime.format(r.getFollowedUpAt()));
        m.put("send_error", r.getSendError());
        m.put("feedback_score", r.getFeedbackScore());
        m.put("delivery_checked_at", PyTime.format(r.getDeliveryCheckedAt()));
        m.put("reply_checked_at", PyTime.format(r.getReplyCheckedAt()));
        m.put("created_at", PyTime.format(r.getCreatedAt()));
        m.put("updated_at", PyTime.format(r.getUpdatedAt()));
        return m;
    }
}
