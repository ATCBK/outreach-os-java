package com.outreach.service;

import com.outreach.entity.AutomationRule;
import com.outreach.entity.Campaign;
import com.outreach.entity.Contact;
import com.outreach.entity.EmailRecord;
import com.outreach.entity.EmailTemplate;
import com.outreach.entity.Resume;
import com.outreach.mapper.AutomationRuleMapper;
import com.outreach.mapper.CampaignMapper;
import com.outreach.mapper.ContactMapper;
import com.outreach.mapper.EmailRecordMapper;
import com.outreach.mapper.EmailTemplateMapper;
import com.outreach.mapper.ResumeMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.io.File;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/** Port of services/follow_up.py. */
@Service
@RequiredArgsConstructor
public class FollowUpService {
    private static final List<String> NO_REPLY_STATUSES = List.of("sent", "delivered", "bounced");
    private static final List<String> CHAIN_LIVE_STATUSES = List.of(
            "queued", "sending", "sent", "delivered", "replied", "interview", "rejected");
    private static final List<String> REPLIED_STATUSES = List.of("replied", "interview", "rejected");

    private final EmailRecordMapper recordMapper;
    private final EmailTemplateMapper templateMapper;
    private final ContactMapper contactMapper;
    private final CampaignMapper campaignMapper;
    private final ResumeMapper resumeMapper;
    private final AutomationRuleMapper ruleMapper;
    private final AutomationRulesService rulesService;
    private final EmailGeneratorService generator;
    private final SeedingService seedingService;

    public int seedFollowUpTemplate() {
        List<EmailTemplate> follow = templateMapper.listByType("follow_up");
        if (!follow.isEmpty()) return 0;
        LocalDateTime now = LocalDateTime.now();
        EmailTemplate t = new EmailTemplate();
        t.setName("自动跟进模板");
        t.setDescription("占位模板：可在模板块中编辑正文，自动跟进会使用它。");
        t.setStrategyType(null);
        t.setTemplateType("follow_up");
        t.setSubjectTemplate(EmailGeneratorService.FOLLOW_UP_SUBJECT);
        t.setBodyTemplate(EmailGeneratorService.FOLLOW_UP_BODY);
        t.setVariables("[\"contact_name\", \"contact_company\", \"my_name\", \"my_school\", \"my_github\"]");
        t.setUsageCount(0);
        t.setSuccessRate(0);
        t.setIsActive(1);
        t.setCreatedAt(now);
        t.setUpdatedAt(now);
        templateMapper.insert(t);
        return 1;
    }

    public EmailTemplate pickTemplate(Map<String, Object> rule) {
        Integer templateId = rule.get("template_id") instanceof Number n ? n.intValue() : null;
        if (templateId != null) {
            EmailTemplate t = templateMapper.selectById(templateId);
            if (t != null && t.getTemplateType() != null && "follow_up".equals(t.getTemplateType())) return t;
        }
        return templateMapper.selectFollowUpTemplate(null);
    }

    private Map<String, Object> profileInfo() {
        var p = seedingService.ensureProfile();
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("full_name", p.getFullName() == null ? "" : p.getFullName());
        m.put("school", p.getSchool() == null ? "" : p.getSchool());
        m.put("graduation_year", p.getGraduationYear() == null ? "" : p.getGraduationYear());
        m.put("github_url", p.getGithubUrl() == null ? "" : p.getGithubUrl());
        m.put("signature", p.getSignature() == null ? "" : p.getSignature());
        m.put("email", p.getEmail() == null ? "" : p.getEmail());
        m.put("phone", p.getPhone() == null ? "" : p.getPhone());
        return m;
    }

    private String[] render(EmailTemplate template, EmailRecord record, Contact contact) {
        Map<String, Object> variables = new LinkedHashMap<>();
        variables.put("subject", record.getSubject() == null ? "" : record.getSubject());
        Map<String, Object> contactInfo = new LinkedHashMap<>();
        contactInfo.put("name", contact.getName());
        contactInfo.put("title", contact.getTitle());
        contactInfo.put("email", contact.getEmail());
        contactInfo.put("company", contact.getCompany());
        Map<String, String> rendered = generator.generateEmail(
                template.getSubjectTemplate(), template.getBodyTemplate(),
                variables, contactInfo, null, profileInfo());
        String subject = rendered.get("subject");
        String body = rendered.get("body");
        return new String[]{subject == null ? "" : subject.substring(0, Math.min(500, subject.length())), body == null ? "" : body};
    }

    private boolean chainTerminated(EmailRecord record) {
        return recordMapper.countChainLive(record.getId(), record.getParentRecordId(), CHAIN_LIVE_STATUSES) > 0;
    }

    /**
     * Create queued follow-up records; returns how many were created.
     * Mirrors run_follow_up_pass() including per-campaign scoping and guards.
     */
    public int runFollowUpPass(List<Map<String, Object>> rules, LocalDateTime now) {
        if (now == null) now = LocalDateTime.now();
        int created = 0;
        Map<Integer, EmailTemplate> templateCache = new HashMap<>();

        List<Integer> campaignIds = campaignMapper.listAllIds();
        List<Integer> scopes = new ArrayList<>();
        scopes.add(null);
        scopes.addAll(campaignIds);

        for (Integer campaignId : scopes) {
            Map<String, Object> rule = rulesService.resolve(rules, "follow_up", campaignId);
            if (!AutomationRulesService.toBool(rule.getOrDefault("enabled", true))) continue;
            int delay = AutomationRulesService.toInt(rule.get("delay_days"), 30);
            int maxFollowUps = AutomationRulesService.toInt(rule.get("max_follow_ups"), 1);
            int cap = AutomationRulesService.toInt(rule.get("pending_cap"), 5);

            // Narrow candidate query in SQL (status/no-reply/unfollowed); exact delay math in Java.
            List<EmailRecord> candidates = recordMapper.listNoReplyCandidates(campaignId, NO_REPLY_STATUSES, 200);
            int pending = 0;
            Set<Integer> touched = new LinkedHashSet<>();
            boolean touchedAny = false;
            for (EmailRecord record : candidates) {
                if (pending >= cap) break;
                if (!AutomationRulesService.followUpReady(record, rule, now)) continue;

                if (recordMapper.countOtherReplied(record.getContactId(), record.getId(), REPLIED_STATUSES) > 0) {
                    recordMapper.updateSelective(record.getId(), Map.of("followed_up_at", now));
                    touchedAny = true;
                    continue;
                }
                long chain = recordMapper.countChainFollowUps(record.getId());
                if (chain >= maxFollowUps) {
                    recordMapper.updateSelective(record.getId(), Map.of("followed_up_at", now));
                    touchedAny = true;
                    continue;
                }
                if (chainTerminated(record)) continue;
                if (touched.contains(record.getContactId())) continue;

                Object tplKey = rule.get("template_id");
                Integer cacheKey = tplKey instanceof Number n ? n.intValue() : -1;
                if (!templateCache.containsKey(cacheKey)) templateCache.put(cacheKey, pickTemplate(rule));
                EmailTemplate template = templateCache.get(cacheKey);
                Contact contact = contactMapper.selectById(record.getContactId());
                if (template == null || contact == null || contact.getEmail() == null || contact.getEmail().isEmpty()) continue;

                String[] rendered = render(template, record, contact);
                LocalDateTime ts = LocalDateTime.now();
                EmailRecord kid = new EmailRecord();
                kid.setContactId(contact.getId());
                kid.setTemplateId(template.getId());
                kid.setResumeId(record.getResumeId());
                kid.setCampaignId(record.getCampaignId());
                kid.setSubject(rendered[0]);
                kid.setBody(rendered[1]);
                kid.setStatus("queued");
                kid.setIsFollowUp(1);
                kid.setParentRecordId(record.getId());
                kid.setSource("auto_follow_up");
                kid.setAiEnhanced(0);
                kid.setIsDemo(0);
                kid.setCreatedAt(ts);
                kid.setUpdatedAt(ts);
                recordMapper.insert(kid);
                recordMapper.updateSelective(record.getId(), Map.of("followed_up_at", now));
                touched.add(contact.getId());
                created++;
                pending++;
                touchedAny = true;
            }
        }
        return created;
    }

    public String attachmentsFor(EmailRecord parent) {
        if (parent.getResumeId() == null) return null;
        Resume resume = resumeMapper.selectById(parent.getResumeId());
        if (resume == null || resume.getFilePath() == null || resume.getFilePath().isEmpty()) return null;
        return new File(resume.getFilePath()).isFile() ? resume.getFilePath() : null;
    }
}
