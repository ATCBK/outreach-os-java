package com.outreach.service;

import com.outreach.common.ApiException;
import com.outreach.common.Helpers;
import com.outreach.common.JsonUtil;
import com.outreach.common.PyTime;
import com.outreach.entity.Contact;
import com.outreach.entity.EmailRecord;
import com.outreach.entity.EmailTemplate;
import com.outreach.entity.Profile;
import com.outreach.entity.Resume;
import com.outreach.mapper.ContactMapper;
import com.outreach.mapper.EmailRecordMapper;
import com.outreach.mapper.EmailTemplateMapper;
import com.outreach.mapper.ProfileMapper;
import com.outreach.mapper.ResumeMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** Port of api/emails.py route logic (generation, records, stats, state changes). */
@Service
@RequiredArgsConstructor
public class EmailService {
    private static final List<String> ACTIVE = List.of("sent", "replied", "interview");
    private static final String ONE_VERSION_DETAIL =
            "该联系人已有发送记录，一人只应发送一个版本。请先在跟进中处理原记录。";

    private final EmailRecordMapper recordMapper;
    private final EmailTemplateMapper templateMapper;
    private final ContactMapper contactMapper;
    private final ResumeMapper resumeMapper;
    private final ProfileMapper profileMapper;
    private final JsonUtil json;
    private final AiEnhanceHelper aiHelper;
    private final AutomationRulesService automationRules;
    private final EmailGeneratorService generator;
    private final RecordSerializerService serializer;

    public Map<String, Object> profileInfo() {
        Profile p = profileMapper.selectById(1);
        Map<String, Object> m = new LinkedHashMap<>();
        if (p == null) {
            m.put("full_name", "");
            m.put("school", "");
            m.put("github_url", "");
            m.put("email", "");
            m.put("phone", "");
            m.put("signature", "");
            return m;
        }
        m.put("full_name", nz(p.getFullName()));
        m.put("school", nz(p.getSchool()));
        m.put("github_url", nz(p.getGithubUrl()));
        m.put("email", nz(p.getEmail()));
        m.put("phone", nz(p.getPhone()));
        m.put("signature", nz(p.getSignature()));
        return m;
    }

    private static String nz(String s) { return s == null ? "" : s; }

    public Map<String, Object> resumeData(Resume r) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("full_name", r.getFullName());
        m.put("email", r.getEmail());
        m.put("phone", r.getPhone());
        m.put("summary", r.getSummary());
        m.put("skills", json.parseList(r.getSkills()));
        m.put("experience", json.parseList(r.getExperience()));
        m.put("education", json.parseList(r.getEducation()));
        return m;
    }

    public boolean hasOtherActiveOutreach(int contactId, int excludeId) {
        return recordMapper.countOtherActiveOutreach(contactId, excludeId, ACTIVE) > 0;
    }

    /* ---------------- generate ---------------- */

    public static final Map<String, List<String>> PERSONALIZATION_VARS_BY_STRATEGY = new LinkedHashMap<>();
    static {
        PERSONALIZATION_VARS_BY_STRATEGY.put("C", List.of("specific_article", "specific_view", "specific_question"));
        PERSONALIZATION_VARS_BY_STRATEGY.put("D", List.of("product", "specific_scenario", "specific_problem", "demo_link"));
        PERSONALIZATION_VARS_BY_STRATEGY.put("E", List.of("article", "specific_view", "my_project"));
    }

    public static final List<String> PERSONALIZATION_VARS;
    static {
        List<String> all = new ArrayList<>();
        for (List<String> v : PERSONALIZATION_VARS_BY_STRATEGY.values()) {
            for (String s : v) if (!all.contains(s)) all.add(s);
        }
        PERSONALIZATION_VARS = all;
    }

    public Map<String, Object> generate(Map<String, Object> req) {
        Integer contactId = req.get("contact_id") instanceof Number n ? n.intValue() : null;
        if (contactId == null) throw ApiException.unprocessable("contact_id required");
        Contact contact = contactMapper.selectById(contactId);
        if (contact == null) throw ApiException.notFound("Contact not found");

        Map<String, Object> resumeData = null;
        Integer resumeId = req.get("resume_id") instanceof Number n ? n.intValue() : null;
        if (resumeId != null) {
            Resume resume = resumeMapper.selectById(resumeId);
            if (resume == null) throw ApiException.notFound("Resume not found");
            resumeData = new LinkedHashMap<>();
            resumeData.put("full_name", resume.getFullName());
            resumeData.put("email", resume.getEmail());
            resumeData.put("phone", resume.getPhone());
            resumeData.put("summary", resume.getSummary());
            resumeData.put("skills", json.parseList(resume.getSkills()));
            resumeData.put("experience", json.parseList(resume.getExperience()));
            resumeData.put("education", json.parseList(resume.getEducation()));
        }

        EmailTemplate template;
        Integer templateId = req.get("template_id") instanceof Number n ? n.intValue() : null;
        String reqStrategy = req.get("strategy_type") == null ? null : String.valueOf(req.get("strategy_type")).trim().toUpperCase();
        if (templateId != null) {
            template = templateMapper.selectById(templateId);
            if (template == null) throw ApiException.notFound("Template not found");
        } else {
            String strategy = reqStrategy;
            if (strategy == null || strategy.isEmpty()) strategy = EmailGeneratorService.strategyForCategory(contact.categoryValue());
            template = templateMapper.selectByStrategyActive(strategy);
        }
        if (template == null) throw ApiException.notFound("No suitable template found");
        if (template.getIsActive() == null || template.getIsActive() == 0) {
            throw ApiException.badRequest("模板已停用");
        }

        Map<String, Object> contactInfo = new LinkedHashMap<>();
        contactInfo.put("name", contact.getName());
        contactInfo.put("title", contact.getTitle());
        contactInfo.put("email", contact.getEmail());
        contactInfo.put("company", contact.getCompany());

        Map<String, Object> variables = req.get("custom_variables") instanceof Map<?, ?> m
                ? toMap(m) : new LinkedHashMap<>();

        // personalization validation for C/D/E
        java.util.Set<String> strategyCodes = new java.util.HashSet<>();
        if (template.getStrategyType() != null) strategyCodes.add(template.getStrategyType().toUpperCase());
        if (reqStrategy != null) strategyCodes.add(reqStrategy);
        List<String> activeCodes = new ArrayList<>();
        for (String code : PERSONALIZATION_VARS_BY_STRATEGY.keySet()) {
            if (strategyCodes.contains(code)) activeCodes.add(code);
        }
        if (!activeCodes.isEmpty()) {
            List<String> allowed = new ArrayList<>();
            for (String code : activeCodes) allowed.addAll(PERSONALIZATION_VARS_BY_STRATEGY.get(code));
            String text = nz(template.getSubjectTemplate()) + "\n" + nz(template.getBodyTemplate());
            java.util.Set<String> used = new java.util.LinkedHashSet<>();
            java.util.regex.Matcher mm = java.util.regex.Pattern.compile("\\{\\{\\s*([A-Za-z_][A-Za-z0-9_]*)").matcher(text);
            while (mm.find()) used.add(mm.group(1));
            List<String> missing = new ArrayList<>();
            for (String key : used) {
                if (!PERSONALIZATION_VARS.contains(key) || !allowed.contains(key)) continue;
                Object v = variables.get(key);
                boolean has = v != null && (!(v instanceof String s) || !s.trim().isEmpty());
                if (!has) missing.add(key);
            }
            if (!missing.isEmpty()) {
                throw ApiException.unprocessable("缺少个性化变量：" + String.join("、", missing));
            }
        }

        Map<String, String> rendered = generator.generateEmail(
                template.getSubjectTemplate(), template.getBodyTemplate(), variables,
                contactInfo, resumeData, profileInfo());
        String subject = rendered.get("subject");
        String body = rendered.get("body");
        boolean aiEnhanced = false;
        String aiProvider = null;

        boolean useAi = req.get("use_ai_enhancement") == null || Boolean.parseBoolean(String.valueOf(req.get("use_ai_enhancement")));
        if (useAi) {
            // AI enhancement is best-effort: template output is always valid.
            Map<String, Object> enhanced = aiHelper.enhanceEmail(subject, body, contactInfo, resumeData);
            if (enhanced != null) {
                subject = String.valueOf(enhanced.get("subject"));
                body = String.valueOf(enhanced.get("body"));
                aiEnhanced = true;
                aiProvider = enhanced.get("provider") == null ? null : String.valueOf(enhanced.get("provider"));
            }
        }

        recordMapperTouchTemplate(template.getId());

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("subject", subject);
        out.put("body", body);
        out.put("template_used", template.getName());
        out.put("ai_enhanced", aiEnhanced);
        out.put("ai_provider", aiProvider);
        return out;
    }

    private void recordMapperTouchTemplate(int templateId) {
        templateMapper.incrementUsage(templateId);
    }

    @SuppressWarnings("unchecked")
    private static Map<String, Object> toMap(Map<?, ?> m) {
        Map<String, Object> out = new LinkedHashMap<>();
        for (Map.Entry<?, ?> e : m.entrySet()) out.put(String.valueOf(e.getKey()), e.getValue());
        return out;
    }

    /* ---------------- records ---------------- */

    public Map<String, Object> listRecords(int page, int pageSize, String status, Integer contactId,
                                           Integer campaignId, String q, String delivery, String reply,
                                           boolean includeDemo) {
        String statusNorm = status == null || status.isBlank() ? null : status.trim().toLowerCase();
        if (statusNorm != null && !EmailStatusService.LABELS.containsKey(statusNorm)) {
            throw ApiException.unprocessable("status: invalid value");
        }
        List<Integer> contactIds = null;
        if (q != null && !q.isBlank()) {
            String like = "%" + q.trim().toLowerCase() + "%";
            contactIds = contactMapper.searchIds(like);
            if (contactIds == null) contactIds = new ArrayList<>();
        }
        int offset = (page - 1) * pageSize;
        long total = recordMapper.countFiltered(statusNorm, contactId, campaignId, includeDemo, q == null ? null : q.trim().toLowerCase(), contactIds, delivery, reply, null);
        List<EmailRecord> rows = recordMapper.listFiltered(statusNorm, contactId, campaignId, includeDemo, q == null ? null : q.trim().toLowerCase(), contactIds, delivery, reply, null, offset, pageSize);
        int followDays = currentFollowUpDays();
        List<Map<String, Object>> items = serializer.serializeMany(rows, followDays);
        return Helpers.pagination(items, total, page, pageSize);
    }

    public int currentFollowUpDays() {
        try {
            Map<String, Object> rule = automationRules.resolveFor("follow_up", null);
            Object d = rule.get("delay_days");
            return d instanceof Number n && n.intValue() > 0 ? n.intValue() : 5;
        } catch (Exception e) {
            return 5;
        }
    }

    public Map<String, Object> createRecord(Map<String, Object> req) {
        Integer contactId = req.get("contact_id") instanceof Number n ? n.intValue() : null;
        if (contactId == null) throw ApiException.unprocessable("contact_id required");
        Contact contact = contactMapper.selectById(contactId);
        if (contact == null) throw ApiException.notFound("Contact not found");
        Integer templateId = req.get("template_id") instanceof Number n ? n.intValue() : null;
        if (templateId != null && templateMapper.selectById(templateId) == null) {
            throw ApiException.notFound("Template not found");
        }
        Integer resumeId = req.get("resume_id") instanceof Number n ? n.intValue() : null;
        if (resumeId != null && resumeMapper.selectById(resumeId) == null) {
            throw ApiException.notFound("Resume not found");
        }
        String subject = req.get("subject") == null ? "" : String.valueOf(req.get("subject"));
        String body = req.get("body") == null ? "" : String.valueOf(req.get("body"));
        if (subject.isEmpty() || subject.length() > 500 || body.isEmpty()) {
            throw ApiException.unprocessable("subject/body invalid");
        }
        LocalDateTime now = LocalDateTime.now();
        EmailRecord r = new EmailRecord();
        r.setContactId(contactId);
        r.setTemplateId(templateId);
        r.setResumeId(resumeId);
        r.setCampaignId(null);
        r.setSubject(subject);
        r.setBody(body);
        r.setNotes(req.get("notes") == null ? null : String.valueOf(req.get("notes")));
        r.setStatus("draft");
        r.setAiEnhanced(0);
        r.setIsFollowUp(0);
        r.setIsDemo(0);
        r.setCreatedAt(now);
        r.setUpdatedAt(now);
        recordMapper.insert(r);
        return serializer.recordResponse(recordMapper.selectById(r.getId()));
    }

    public Map<String, Object> getRecord(int id) {
        EmailRecord r = recordMapper.selectById(id);
        if (r == null) throw ApiException.notFound("Email record not found");
        return serializer.recordResponse(r);
    }

    public Map<String, Object> updateRecord(int id, Map<String, Object> payload) {
        EmailRecord r = recordMapper.selectById(id);
        if (r == null) throw ApiException.notFound("Email record not found");
        Map<String, Object> fields = new LinkedHashMap<>();
        String newStatus = null;
        if (payload.get("status") != null) {
            newStatus = String.valueOf(payload.get("status")).trim().toLowerCase();
            if (!EmailStatusService.LABELS.containsKey(newStatus)) {
                throw ApiException.unprocessable("status: invalid value");
            }
        }
        if (newStatus != null && ACTIVE.contains(newStatus) && !ACTIVE.contains(r.statusValue())
                && hasOtherActiveOutreach(r.getContactId(), r.getId())) {
            throw ApiException.conflict(ONE_VERSION_DETAIL);
        }
        if (newStatus != null) fields.put("status", newStatus);
        if (payload.get("subject") != null) fields.put("subject", String.valueOf(payload.get("subject")));
        if (payload.get("body") != null) fields.put("body", String.valueOf(payload.get("body")));
        if (payload.get("notes") != null) fields.put("notes", String.valueOf(payload.get("notes")));
        if (payload.get("feedback_score") != null) {
            int score = ((Number) payload.get("feedback_score")).intValue();
            if (score < 1 || score > 5) throw ApiException.unprocessable("feedback_score: must be 1..5");
            fields.put("feedback_score", score);
        }
        if (payload.get("sent_at") != null) fields.put("sent_at", parseTime(payload.get("sent_at")));
        if (payload.get("reply_received_at") != null) fields.put("reply_received_at", parseTime(payload.get("reply_received_at")));

        if (newStatus != null && ACTIVE.contains(newStatus)) {
            LocalDateTime now = LocalDateTime.now();
            if (r.getSentAt() == null && !fields.containsKey("sent_at")) fields.put("sent_at", now);
            if (("replied".equals(newStatus) || "interview".equals(newStatus))
                    && r.getReplyReceivedAt() == null && !fields.containsKey("reply_received_at")) {
                fields.put("reply_received_at", now);
            }
        }
        fields.put("updated_at", LocalDateTime.now());
        recordMapper.updateSelective(id, fields);
        return serializer.recordResponse(recordMapper.selectById(id));
    }

    private static LocalDateTime parseTime(Object v) {
        if (v == null) return null;
        try {
            return LocalDateTime.parse(String.valueOf(v).trim(), PyTime.PARSER);
        } catch (Exception e) {
            throw ApiException.unprocessable("invalid datetime");
        }
    }

    public void deleteRecord(int id) {
        EmailRecord r = recordMapper.selectById(id);
        if (r == null) throw ApiException.notFound("Email record not found");
        recordMapper.deleteById(id);
    }

    public Map<String, Object> markSent(int id) {
        EmailRecord r = recordMapper.selectById(id);
        if (r == null) throw ApiException.notFound("Email record not found");
        if ("replied".equals(r.statusValue()) || "interview".equals(r.statusValue())) {
            return serializer.recordResponse(r);
        }
        if (!ACTIVE.contains(r.statusValue()) && hasOtherActiveOutreach(r.getContactId(), r.getId())) {
            throw ApiException.conflict(ONE_VERSION_DETAIL);
        }
        Map<String, Object> fields = new LinkedHashMap<>();
        fields.put("status", "sent");
        if (r.getSentAt() == null) fields.put("sent_at", LocalDateTime.now());
        fields.put("updated_at", LocalDateTime.now());
        recordMapper.updateSelective(id, fields);
        return serializer.recordResponse(recordMapper.selectById(id));
    }

    public Map<String, Object> markFollowedUp(int id) {
        EmailRecord r = recordMapper.selectById(id);
        if (r == null) throw ApiException.notFound("Email record not found");
        if (!"sent".equals(r.statusValue())) {
            throw ApiException.badRequest("Only sent emails can be marked as followed up");
        }
        if (r.getFollowedUpAt() != null) return serializer.recordResponse(r);
        Map<String, Object> fields = new LinkedHashMap<>();
        fields.put("followed_up_at", LocalDateTime.now());
        fields.put("updated_at", LocalDateTime.now());
        recordMapper.updateSelective(id, fields);
        return serializer.recordResponse(recordMapper.selectById(id));
    }

    public Map<String, Object> stats() {
        long total = recordMapper.countNonDemo();
        Map<String, Object> byStatus = new LinkedHashMap<>();
        for (Map<String, Object> row : recordMapper.countByStatus()) {
            String key = row.get("status") == null ? "" : String.valueOf(row.get("status")).toLowerCase();
            Object cnt = row.get("count") == null ? row.get("cnt") : row.get("count");
            byStatus.put(key, cnt == null ? 0 : ((Number) cnt).longValue());
        }
        long aiEnhanced = recordMapper.countAiEnhanced();
        long positive = recordMapper.countPositiveFeedback();
        long sentCohort = recordMapper.countSentEver();
        long repliedCohort = recordMapper.countRepliedEver();
        int replyRate = sentCohort > 0 ? (int) Math.round(repliedCohort * 100.0 / sentCohort) : 0;
        replyRate = Math.min(replyRate, 100);
        int successRate = sentCohort > 0 ? (int) ((double) positive / sentCohort * 100) : 0;
        successRate = Math.min(successRate, 100);
        long delivered = getLong(byStatus, "sent") + getLong(byStatus, "delivered") + getLong(byStatus, "replied")
                + getLong(byStatus, "interview") + getLong(byStatus, "rejected");
        long undelivered = getLong(byStatus, "undelivered") + getLong(byStatus, "bounced") + getLong(byStatus, "failed");
        Map<String, Object> byDelivery = new LinkedHashMap<>();
        byDelivery.put("delivered", delivered);
        byDelivery.put("undelivered", undelivered);
        byDelivery.put("unchecked", Math.max(total - delivered - undelivered, 0));
        Map<String, Object> byReply = new LinkedHashMap<>();
        byReply.put("replied", getLong(byStatus, "replied"));
        byReply.put("interview", getLong(byStatus, "interview"));
        byReply.put("rejected", getLong(byStatus, "rejected"));

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("total", total);
        out.put("by_status", byStatus);
        out.put("by_delivery", byDelivery);
        out.put("by_reply", byReply);
        out.put("ai_enhanced_count", aiEnhanced);
        out.put("ai_enhancement_rate", total > 0 ? (int) ((double) aiEnhanced / total * 100) : 0);
        out.put("success_rate", successRate);
        out.put("positive_feedback_count", positive);
        out.put("sent_ever", sentCohort);
        out.put("replied_ever", repliedCohort);
        out.put("reply_rate", replyRate);
        return out;
    }

    private static long getLong(Map<String, Object> m, String key) {
        Object v = m.get(key);
        return v instanceof Number n ? n.longValue() : 0;
    }
}
