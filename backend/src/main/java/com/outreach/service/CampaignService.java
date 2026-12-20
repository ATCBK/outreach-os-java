package com.outreach.service;

import com.outreach.common.Helpers;
import com.outreach.common.JsonUtil;
import com.outreach.common.PyTime;
import com.outreach.entity.Campaign;
import com.outreach.entity.Company;
import com.outreach.entity.Contact;
import com.outreach.entity.EmailRecord;
import com.outreach.entity.EmailTemplate;
import com.outreach.entity.Profile;
import com.outreach.mapper.CampaignMapper;
import com.outreach.mapper.CompanyMapper;
import com.outreach.mapper.ContactMapper;
import com.outreach.mapper.EmailRecordMapper;
import com.outreach.mapper.EmailTemplateMapper;
import com.outreach.mapper.ProfileMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Random;

/** Port of services/campaign_service.py (prepare, counts, variants, serialization). */
@Service
@RequiredArgsConstructor
public class CampaignService {
    public static final List<String> REACHED_STATUSES = List.of(
            "sent", "delivered", "undelivered", "bounced", "replied", "interview", "rejected");
    public static final List<String> ACTIVE_STATUSES = List.of(
            "queued", "sending", "sent", "delivered", "undelivered", "bounced", "replied", "interview", "rejected");

    private final EmailRecordMapper recordMapper;
    private final EmailTemplateMapper templateMapper;
    private final CompanyMapper companyMapper;
    private final ContactMapper contactMapper;
    private final ProfileMapper profileMapper;
    private final CampaignMapper campaignMapper;
    private final JsonUtil json;
    private final EmailGeneratorService generator;
    private final Random random = new Random();

    public List<Integer> templateIds(Campaign c) { return json.parseIntList(c.getTemplateIds()); }
    public List<Integer> companyIds(Campaign c) { return json.parseIntList(c.getCompanyIds()); }

    public static double replyRate(Map<String, Integer> stat) {
        int sent = stat.getOrDefault("sent", 0);
        int replied = stat.getOrDefault("replied", 0);
        return sent > 0 ? (replied * 100.0 / sent) : 0.0;
    }

    /** Global sent/replied counts per template (interview and rejected imply replied). */
    public Map<Integer, Map<String, Integer>> historicalStats(List<Integer> templateIds) {
        Map<Integer, Map<String, Integer>> stats = new HashMap<>();
        for (Integer id : templateIds) {
            Map<String, Integer> m = new HashMap<>();
            m.put("sent", 0);
            m.put("replied", 0);
            stats.put(id, m);
        }
        if (templateIds.isEmpty()) return stats;
        for (Map<String, Object> row : recordMapper.countByTemplateStatuses(templateIds)) {
            Object tid = row.get("template_id");
            if (tid == null) continue;
            int id = ((Number) tid).intValue();
            Map<String, Integer> bucket = stats.get(id);
            if (bucket == null) continue;
            String status = row.get("status") == null ? "" : String.valueOf(row.get("status")).toLowerCase();
            long count = row.get("count") == null ? 0 : ((Number) row.get("count")).longValue();
            if (List.of("sent", "replied", "interview").contains(status)) bucket.put("sent", bucket.get("sent") + (int) count);
            if (List.of("replied", "interview").contains(status)) bucket.put("replied", bucket.get("replied") + (int) count);
        }
        return stats;
    }

    public EmailTemplate chooseTemplate(List<EmailTemplate> templates, String abMode, Map<Integer, Map<String, Integer>> stats) {
        if (templates.isEmpty()) return null;
        if (templates.size() == 1) return templates.get(0);
        String mode = abMode == null ? "random" : abMode;
        switch (mode) {
            case "round_robin" -> {
                int minimum = Integer.MAX_VALUE;
                for (EmailTemplate t : templates) minimum = Math.min(minimum, stats.getOrDefault(t.getId(), Map.of()).getOrDefault("sent", 0));
                List<EmailTemplate> candidates = new ArrayList<>();
                for (EmailTemplate t : templates) if (stats.getOrDefault(t.getId(), Map.of()).getOrDefault("sent", 0) == minimum) candidates.add(t);
                return candidates.get(random.nextInt(candidates.size()));
            }
            case "weighted" -> {
                List<Double> weights = new ArrayList<>();
                double total = 0;
                for (EmailTemplate t : templates) {
                    Map<String, Integer> stat = stats.getOrDefault(t.getId(), Map.of("sent", 0, "replied", 0));
                    double w = stat.getOrDefault("sent", 0) >= 10 ? replyRate(stat) + 1.0 : 5.0;
                    weights.add(w);
                    total += w;
                }
                double pick = random.nextDouble() * total;
                double acc = 0;
                for (int i = 0; i < templates.size(); i++) {
                    acc += weights.get(i);
                    if (pick < acc) return templates.get(i);
                }
                return templates.get(templates.size() - 1);
            }
            case "explore" -> {
                List<EmailTemplate> qualified = new ArrayList<>();
                for (EmailTemplate t : templates) if (stats.getOrDefault(t.getId(), Map.of()).getOrDefault("sent", 0) >= 10) qualified.add(t);
                if (!qualified.isEmpty() && random.nextDouble() < 0.7) {
                    EmailTemplate best = qualified.get(0);
                    for (EmailTemplate t : qualified) {
                        if (replyRate(stats.get(t.getId())) > replyRate(stats.get(best.getId()))) best = t;
                    }
                    return best;
                }
                return templates.get(random.nextInt(templates.size()));
            }
            default -> { return templates.get(random.nextInt(templates.size())); }
        }
    }

    public List<EmailTemplate> validCampaignTemplates(List<Integer> templateIds) {
        List<EmailTemplate> ordered = new ArrayList<>();
        Map<Integer, EmailTemplate> byId = new HashMap<>();
        for (EmailTemplate t : templateMapper.listAll()) byId.put(t.getId(), t);
        for (Integer id : templateIds) {
            EmailTemplate t = byId.get(id);
            if (t == null) continue;
            if (t.getIsActive() == null || t.getIsActive() == 0) continue;
            if (!EmailGeneratorService.isBulkReady(t.getSubjectTemplate(), t.getBodyTemplate())) continue;
            ordered.add(t);
        }
        return ordered;
    }

    private Map<String, Object> profileInfo() {
        Profile p = profileMapper.selectById(1);
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("full_name", p == null || p.getFullName() == null ? "" : p.getFullName());
        m.put("school", p == null || p.getSchool() == null ? "" : p.getSchool());
        m.put("github_url", p == null || p.getGithubUrl() == null ? "" : p.getGithubUrl());
        m.put("email", p == null || p.getEmail() == null ? "" : p.getEmail());
        m.put("phone", p == null || p.getPhone() == null ? "" : p.getPhone());
        m.put("signature", p == null || p.getSignature() == null ? "" : p.getSignature());
        return m;
    }

    /** Regenerate one EmailRecord per company with a valid email. */
    public Map<String, Object> prepare(Campaign campaign) {
        String status = campaign.statusValue();
        if (status.equals("running") || status.equals("paused")) {
            throw new IllegalArgumentException("活动正在运行或已暂停，不能重新准备");
        }
        List<EmailRecord> existing = recordMapper.listCampaignRecords(campaign.getId());
        for (EmailRecord r : existing) {
            if (List.of("sent", "replied", "interview").contains(r.statusValue())) {
                throw new IllegalArgumentException("活动已有发送历史，不能重新准备；请新建活动");
            }
        }
        for (EmailRecord r : existing) recordMapper.deleteById(r.getId());

        List<Integer> companyIds = companyIds(campaign);
        Map<Integer, Company> companies = new HashMap<>();
        if (!companyIds.isEmpty()) {
            for (Company c : companyMapper.selectByIds(companyIds)) companies.put(c.getId(), c);
        }
        List<EmailTemplate> templates = validCampaignTemplates(templateIds(campaign));
        List<Integer> tids = new ArrayList<>();
        for (EmailTemplate t : templates) tids.add(t.getId());
        Map<Integer, Map<String, Integer>> stats = historicalStats(tids);
        Map<String, Object> profileInfo = profileInfo();
        boolean dryRun = campaign.getDryRun() != null && campaign.getDryRun() != 0;

        int prepared = 0, skipped = 0, failed = 0;
        int total = companyIds.size();
        java.util.Set<Integer> seenContacts = new java.util.HashSet<>();

        for (Integer companyId : companyIds) {
            Company company = companies.get(companyId);
            if (company == null) { skipped++; continue; }
            String email = Helpers.normalizeEmail(company.getEmail());
            if (email.isEmpty() || !Helpers.isValidEmail(email)) { skipped++; continue; }

            Contact contact = contactMapper.selectByEmailLower(email);
            if (contact == null) {
                LocalDateTime now = LocalDateTime.now();
                Contact fresh = new Contact();
                fresh.setName(company.getName() + " 招聘团队");
                fresh.setEmail(email);
                fresh.setCompany(company.getName());
                fresh.setCompanyId(company.getId());
                fresh.setTitle("招聘团队");
                fresh.setCategory("recruiter");
                fresh.setTags("company-lead");
                fresh.setNotes("由公司库自动创建");
                fresh.setIsDemo(0);
                fresh.setCreatedAt(now);
                fresh.setUpdatedAt(now);
                contactMapper.insert(fresh);
                contact = contactMapper.selectByEmailLower(email);
            } else if (contact.getCompanyId() == null) {
                Map<String, Object> f = new LinkedHashMap<>();
                f.put("company_id", company.getId());
                contactMapper.updateCompanyId(contact.getId(), company.getId());
                contact.setCompanyId(company.getId());
            }

            if (!seenContacts.add(contact.getId())) { skipped++; continue; }

            if (recordMapper.countOtherActiveOutreach(contact.getId(), -1,
                    List.of("queued", "sending", "sent", "replied", "interview")) > 0) {
                skipped++;
                continue;
            }

            EmailTemplate template = chooseTemplate(templates, campaign.getAbMode(), stats);
            if (template == null) { failed++; continue; }

            Map<String, Integer> ts = stats.computeIfAbsent(template.getId(), k -> new HashMap<>(Map.of("sent", 0, "replied", 0)));
            ts.put("sent", ts.getOrDefault("sent", 0) + 1);

            Map<String, Object> contactInfo = new LinkedHashMap<>();
            contactInfo.put("name", contact.getName());
            contactInfo.put("title", contact.getTitle());
            contactInfo.put("company", contact.getCompany() == null || contact.getCompany().isEmpty() ? company.getName() : contact.getCompany());
            contactInfo.put("email", contact.getEmail());
            Map<String, String> rendered;
            try {
                rendered = generator.generateEmail(template.getSubjectTemplate(), template.getBodyTemplate(),
                        new LinkedHashMap<>(), contactInfo, null, profileInfo);
            } catch (Exception e) { failed++; continue; }
            String subject = rendered.get("subject") == null ? "" : rendered.get("subject").trim();
            String body = rendered.get("body") == null ? "" : rendered.get("body").trim();
            if (subject.isEmpty() || body.isEmpty()) { failed++; continue; }

            String description = company.getDescription() == null ? "" : company.getDescription().trim();
            String companyLine = "我关注到" + company.getName();
            if (!description.isEmpty()) companyLine += "在" + description.substring(0, Math.min(40, description.length())) + "方向";
            companyLine += "的工作。";
            if (body.startsWith("您好")) {
                int firstNewline = body.indexOf('\n');
                if (firstNewline != -1) {
                    String merged = body.substring(0, firstNewline + 1) + "\n" + companyLine + "\n" + body.substring(firstNewline + 1);
                    while (merged.startsWith("\n")) merged = merged.substring(1);
                    body = merged;
                } else {
                    body = "您好！\n\n" + companyLine + "\n\n" + body;
                }
            } else {
                body = "您好！\n\n" + companyLine + "\n\n" + body;
            }
            if (!subject.contains(company.getName())) {
                subject = (subject + "｜" + company.getName());
                if (subject.length() > 200) subject = subject.substring(0, 200);
            }

            LocalDateTime now = LocalDateTime.now();
            EmailRecord record = new EmailRecord();
            record.setCampaignId(campaign.getId());
            record.setContactId(contact.getId());
            record.setTemplateId(template.getId());
            record.setResumeId(campaign.getResumeId());
            record.setSubject(subject);
            record.setBody(body);
            record.setStatus(dryRun ? "generated" : "queued");
            record.setAiEnhanced(0);
            record.setIsFollowUp(0);
            record.setIsDemo(0);
            record.setCreatedAt(now);
            record.setUpdatedAt(now);
            recordMapper.insert(record);
            prepared++;
        }

        Map<String, Object> fields = new LinkedHashMap<>();
        fields.put("status", "prepared");
        fields.put("started_at", null);
        fields.put("finished_at", null);
        fields.put("last_error", null);
        fields.put("updated_at", LocalDateTime.now());
        campaignMapper.updatePrepared(campaign.getId(), "prepared");
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("prepared", prepared);
        out.put("skipped", skipped);
        out.put("failed", failed);
        out.put("total", total);
        return out;
    }

    public Map<String, Object> buildCounts(int campaignId) {
        Map<String, Object> counts = new LinkedHashMap<>();
        for (String k : List.of("total", "queued", "sending", "sent", "delivered", "replied", "interview", "rejected", "failed", "generated")) {
            counts.put(k, 0);
        }
        for (Map<String, Object> row : recordMapper.countByCampaignStatus(campaignId)) {
            String key = row.get("status") == null ? "" : String.valueOf(row.get("status")).toLowerCase();
            long count = row.get("count") == null ? 0 : ((Number) row.get("count")).longValue();
            counts.put("total", ((Number) counts.get("total")).longValue() + count);
            if (counts.containsKey(key)) counts.put(key, count);
        }
        long sent = 0;
        for (String k : List.of("sent", "delivered", "replied", "interview", "rejected")) sent += ((Number) counts.get(k)).longValue();
        counts.put("sent", sent);
        return counts;
    }

    public List<Map<String, Object>> buildVariants(Campaign campaign) {
        List<Integer> templateIds = templateIds(campaign);
        if (templateIds.isEmpty()) return new ArrayList<>();
        Map<Integer, EmailTemplate> templates = new HashMap<>();
        for (EmailTemplate t : templateMapper.listAll()) templates.put(t.getId(), t);

        Map<Integer, Map<String, Object>> byTemplate = new HashMap<>();
        for (Map<String, Object> row : recordMapper.countByCampaignAndTemplate(campaign.getId(),
                List.of("sent", "delivered", "undelivered", "bounced", "replied", "interview", "rejected"),
                List.of("replied", "interview", "rejected"))) {
            Object tidObj = row.get("template_id");
            if (tidObj == null) continue;
            int tid = ((Number) tidObj).intValue();
            Map<String, Object> bucket = byTemplate.computeIfAbsent(tid, k -> {
                Map<String, Object> m = new LinkedHashMap<>();
                m.put("sent", 0L); m.put("replied", 0L); m.put("interview", 0L); m.put("rejected", 0L);
                return m;
            });
            bucket.put("sent", num(row.get("sent")));
            bucket.put("replied", num(row.get("replied")) - num(row.get("interview")) - num(row.get("rejected")));
            bucket.put("interview", num(row.get("interview")));
            bucket.put("rejected", num(row.get("rejected")));
        }

        List<Map<String, Object>> variants = new ArrayList<>();
        for (Integer templateId : templateIds) {
            EmailTemplate template = templates.get(templateId);
            if (template == null) continue;
            Map<String, Object> b = byTemplate.getOrDefault(templateId, Map.of("sent", 0L, "replied", 0L, "interview", 0L, "rejected", 0L));
            long sent = num(b.get("sent"));
            long replied = num(b.get("replied"));
            long interview = num(b.get("interview"));
            long rejected = num(b.get("rejected"));
            double rate = sent > 0 ? (replied + interview) * 100.0 / sent : 0.0;
            double interviewRate = sent > 0 ? interview * 100.0 / sent : 0.0;
            Map<String, Object> v = new LinkedHashMap<>();
            v.put("template_id", template.getId());
            v.put("name", template.getName());
            v.put("strategy_type", template.getStrategyType());
            v.put("sent", sent);
            v.put("replied", replied);
            v.put("interview", interview);
            v.put("rejected", rejected);
            v.put("reply_rate", round2(rate));
            v.put("interview_rate", round2(interviewRate));
            variants.add(v);
        }
        return variants;
    }

    private static long num(Object v) { return v instanceof Number n ? n.longValue() : 0L; }
    private static double round2(double v) { return Math.round(v * 100.0) / 100.0; }

    public Map<String, Object> serialize(Campaign c, Map<String, Object> counts, List<Map<String, Object>> variants) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", c.getId());
        m.put("name", c.getName());
        m.put("status", c.statusValue());
        m.put("template_ids", templateIds(c));
        m.put("company_ids", companyIds(c));
        m.put("ab_mode", c.getAbMode());
        m.put("daily_limit", c.getDailyLimit());
        m.put("interval_seconds", c.getIntervalSeconds());
        m.put("dry_run", c.getDryRun() != null && c.getDryRun() != 0);
        m.put("resume_id", c.getResumeId());
        m.put("send_window_start", c.getSendWindowStart());
        m.put("send_window_end", c.getSendWindowEnd());
        m.put("scheduled_start_at", PyTime.format(c.getScheduledStartAt()));
        m.put("weekdays_only", c.getWeekdaysOnly() != null && c.getWeekdaysOnly() != 0);
        m.put("last_error", c.getLastError());
        m.put("created_at", PyTime.format(c.getCreatedAt()));
        m.put("started_at", PyTime.format(c.getStartedAt()));
        m.put("finished_at", PyTime.format(c.getFinishedAt()));
        if (counts != null) m.put("counts", counts);
        if (variants != null) m.put("variants", variants);
        return m;
    }

    public Map<String, Object> detail(Campaign c) {
        return serialize(c, buildCounts(c.getId()), buildVariants(c));
    }
}
