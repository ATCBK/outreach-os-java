package com.outreach.service;

import com.outreach.common.Helpers;
import com.outreach.common.PyTime;
import com.outreach.entity.Contact;
import com.outreach.entity.EmailRecord;
import com.outreach.entity.Resume;
import com.outreach.mapper.ContactMapper;
import com.outreach.mapper.EmailRecordMapper;
import com.outreach.mapper.EmailTemplateMapper;
import com.outreach.mapper.ResumeMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** Port of api/dashboard.py: snapshot + compatibility stats. */
@Service
@RequiredArgsConstructor
public class DashboardService {
    private static final List<String> STRATEGY_CODES = List.of("A", "B", "C", "D", "E", "F");
    private static final List<String> NO_REPLY_STATUSES = List.of("sent", "delivered", "bounced");
    private static final String[] WEEKDAY_LABELS = {"周一", "周二", "周三", "周四", "周五", "周六", "周日"};

    private final ContactMapper contactMapper;
    private final EmailRecordMapper recordMapper;
    private final EmailTemplateMapper templateMapper;
    private final ResumeMapper resumeMapper;
    private final AutomationRulesService automationRulesService;

    private int followUpDays() {
        try {
            List<Map<String, Object>> rules = automationRulesService.snapshot();
            Map<String, Object> rule = automationRulesService.resolve(rules, "follow_up", null);
            Object raw = rule.get("delay_days");
            if (raw == null) return Helpers.FOLLOW_UP_DAYS;
            if (raw instanceof Number n) {
                int v = n.intValue();
                return v == 0 ? Helpers.FOLLOW_UP_DAYS : v;
            }
            int v = Integer.parseInt(String.valueOf(raw).trim());
            return v == 0 ? Helpers.FOLLOW_UP_DAYS : v;
        } catch (Exception e) {
            return Helpers.FOLLOW_UP_DAYS;
        }
    }

    private static int toInt(Object v) {
        if (v == null) return 0;
        if (v instanceof Number n) return n.intValue();
        try { return Integer.parseInt(String.valueOf(v).trim()); } catch (Exception e) { return 0; }
    }

    /** Case-insensitive lookup for MyBatis map columns. */
    private static Object mapGet(Map<String, Object> row, String key) {
        if (row == null) return null;
        if (row.containsKey(key)) return row.get(key);
        for (Map.Entry<String, Object> e : row.entrySet()) {
            if (e.getKey() != null && e.getKey().equalsIgnoreCase(key)) return e.getValue();
        }
        return null;
    }

    public Map<String, Object> buildStats() {
        long resumes = resumeMapper.countNonDemo();
        long contacts = contactMapper.countNonDemo();
        long emailsTotal = recordMapper.countNonDemo();
        long drafts = recordMapper.countDraft();
        long replied = recordMapper.countRepliedEver();
        long sentEver = recordMapper.countSentEver();
        int replyRate = sentEver > 0 ? (int) Math.round((double) replied / sentEver * 100) : 0;
        if (replyRate > 100) replyRate = 100;

        LocalDateTime cutoff = LocalDateTime.now().minusDays(followUpDays());
        long followupsDue = recordMapper.countFollowUpsDue(NO_REPLY_STATUSES, cutoff, null);
        long companies = contactMapper.countAllDistinctCompanies();
        long templates = templateMapper.countInitial();

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("resumes", resumes);
        out.put("contacts", contacts);
        out.put("emails_total", emailsTotal);
        out.put("drafts", drafts);
        out.put("sent", sentEver);
        out.put("replied", replied);
        out.put("reply_rate", replyRate);
        out.put("followups_due", followupsDue);
        out.put("companies", companies);
        out.put("templates", templates);
        return out;
    }

    private Map<String, Object> emailItem(EmailRecord record, Contact contact, LocalDateTime now) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", record.getId());
        m.put("contact_id", record.getContactId());
        m.put("contact_name", contact == null ? null : contact.getName());
        m.put("contact_company", contact == null ? null : contact.getCompany());
        m.put("subject", record.getSubject());
        m.put("status", record.statusValue());
        m.put("created_at", PyTime.format(record.getCreatedAt()));
        m.put("sent_at", PyTime.format(record.getSentAt()));
        m.put("followed_up_at", PyTime.format(record.getFollowedUpAt()));
        m.put("follow_up_due", RecordSerializerService.isFollowUpDue(record, now, Helpers.FOLLOW_UP_DAYS));
        return m;
    }

    private Map<Integer, Contact> contactsFor(List<EmailRecord> records) {
        List<Integer> ids = new ArrayList<>();
        for (EmailRecord r : records) {
            if (r.getContactId() != null && !ids.contains(r.getContactId())) ids.add(r.getContactId());
        }
        Map<Integer, Contact> out = new HashMap<>();
        if (ids.isEmpty()) return out;
        for (Contact c : contactMapper.listByIds(ids)) out.put(c.getId(), c);
        return out;
    }

    public List<Map<String, Object>> strategyMix() {
        Map<String, Long> counts = new LinkedHashMap<>();
        for (String code : STRATEGY_CODES) counts.put(code, 0L);
        long totalFromStrategies = 0;
        for (Map<String, Object> row : templateMapper.countByStrategy()) {
            Object strategyRaw = mapGet(row, "strategy");
            if (strategyRaw == null) continue;
            String code = String.valueOf(strategyRaw);
            long count = toLong(mapGet(row, "count"));
            if (counts.containsKey(code)) {
                counts.put(code, count);
                totalFromStrategies += count;
            }
        }
        long totalRecords = recordMapper.countAllRows();
        long unspecified = Math.max(0, totalRecords - totalFromStrategies);
        List<Map<String, Object>> mix = new ArrayList<>();
        for (String code : STRATEGY_CODES) {
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("strategy", code);
            item.put("count", counts.get(code));
            mix.add(item);
        }
        Map<String, Object> unspec = new LinkedHashMap<>();
        unspec.put("strategy", "unspecified");
        unspec.put("count", unspecified);
        mix.add(unspec);
        return mix;
    }

    public List<Map<String, Object>> weeklyActivity(LocalDateTime now) {
        List<Map<String, Object>> points = new ArrayList<>();
        for (int offset = 6; offset >= 0; offset--) {
            LocalDate day = now.minusDays(offset).toLocalDate();
            LocalDateTime start = day.atStartOfDay();
            LocalDateTime end = start.plusDays(1);
            long created = 0;
            for (Map<String, Object> row : recordMapper.countCreatedByDay(start, end)) {
                created += toLong(mapGet(row, "count"));
            }
            long sent = 0;
            for (Map<String, Object> row : recordMapper.countSentByDay(start, end)) {
                sent += toLong(mapGet(row, "count"));
            }
            Map<String, Object> point = new LinkedHashMap<>();
            point.put("date", day.toString());
            point.put("label", WEEKDAY_LABELS[day.getDayOfWeek().getValue() - 1]);
            point.put("created", created);
            point.put("sent", sent);
            points.add(point);
        }
        return points;
    }

    private static class Activity {
        Map<String, Object> item;
        LocalDateTime timestamp;
        Activity(Map<String, Object> item, LocalDateTime timestamp) {
            this.item = item;
            this.timestamp = timestamp;
        }
    }

    public List<Map<String, Object>> recentActivity(LocalDateTime now) {
        List<Activity> activities = new ArrayList<>();

        for (Resume resume : resumeMapper.listRecent(10, null)) {
            LocalDateTime timestamp = resume.getCreatedAt() == null ? now : resume.getCreatedAt();
            String label = (resume.getFullName() == null || resume.getFullName().isEmpty())
                    ? resume.getFilename() : resume.getFullName();
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("id", "resume-" + resume.getId());
            item.put("type", "resume_upload");
            item.put("description", "上传简历：" + label);
            item.put("timestamp", PyTime.format(timestamp));
            activities.add(new Activity(item, timestamp));
        }

        for (Contact contact : contactMapper.listRecent(10, null)) {
            String suffix = (contact.getCompany() == null || contact.getCompany().isEmpty())
                    ? "" : "（" + contact.getCompany() + "）";
            LocalDateTime timestamp = contact.getCreatedAt() == null ? now : contact.getCreatedAt();
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("id", "contact-" + contact.getId());
            item.put("type", "contact_added");
            item.put("description", "新增联系人：" + contact.getName() + suffix);
            item.put("timestamp", PyTime.format(timestamp));
            activities.add(new Activity(item, timestamp));
        }

        for (EmailRecord record : recordMapper.listRecent(10, null)) {
            String statusValue = record.statusValue();
            String activityType;
            LocalDateTime timestamp;
            String description;
            if ("replied".equals(statusValue) || "interview".equals(statusValue)) {
                activityType = "email_replied";
                timestamp = firstNonNull(record.getReplyReceivedAt(), record.getSentAt(),
                        record.getUpdatedAt(), record.getCreatedAt(), now);
                description = ("interview".equals(statusValue) ? "收到面试：" : "收到回复：") + record.getSubject();
            } else if ("sent".equals(statusValue)) {
                activityType = "email_sent";
                timestamp = firstNonNull(record.getSentAt(), record.getCreatedAt(), now);
                description = "发送邮件：" + record.getSubject();
            } else {
                activityType = "email_created";
                timestamp = firstNonNull(record.getCreatedAt(), now);
                description = "创建邮件：" + record.getSubject();
            }
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("id", "email-" + record.getId() + "-" + activityType);
            item.put("type", activityType);
            item.put("description", description);
            item.put("timestamp", PyTime.format(timestamp));
            activities.add(new Activity(item, timestamp));
        }

        // Stable sort: timestamp desc, ties keep insertion order (resumes, contacts, emails).
        activities.sort(Comparator.comparing(
                (Activity a) -> a.timestamp == null ? LocalDateTime.MIN : a.timestamp,
                Comparator.reverseOrder()));
        List<Map<String, Object>> out = new ArrayList<>();
        for (int i = 0; i < activities.size() && i < 10; i++) out.add(activities.get(i).item);
        return out;
    }

    private static LocalDateTime firstNonNull(LocalDateTime... values) {
        for (LocalDateTime v : values) if (v != null) return v;
        return null;
    }

    public Map<String, Object> buildSnapshot() {
        LocalDateTime now = LocalDateTime.now();
        Map<String, Object> stats = buildStats();

        List<EmailRecord> recentRecords = recordMapper.listRecent(20, null);
        Map<Integer, Contact> recentContactMap = contactsFor(recentRecords);

        LocalDateTime cutoff = LocalDateTime.now().minusDays(followUpDays());
        List<EmailRecord> followupRecords = recordMapper.listFollowUpDue(NO_REPLY_STATUSES, cutoff, 20, null);
        Map<Integer, Contact> followupContactMap = contactsFor(followupRecords);

        List<Contact> recentContacts = contactMapper.listRecent(20, null);
        List<Resume> resumes = resumeMapper.listRecent(20, null);

        List<Map<String, Object>> recentEmails = new ArrayList<>();
        for (EmailRecord r : recentRecords) {
            recentEmails.add(emailItem(r, recentContactMap.get(r.getContactId()), now));
        }
        List<Map<String, Object>> followups = new ArrayList<>();
        for (EmailRecord r : followupRecords) {
            followups.add(emailItem(r, followupContactMap.get(r.getContactId()), now));
        }
        List<Map<String, Object>> recentContactItems = new ArrayList<>();
        for (Contact c : recentContacts) {
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("id", c.getId());
            item.put("name", c.getName());
            item.put("company", c.getCompany());
            item.put("title", c.getTitle());
            item.put("category", c.categoryValue());
            item.put("created_at", PyTime.format(c.getCreatedAt()));
            recentContactItems.add(item);
        }
        List<Map<String, Object>> resumeItems = new ArrayList<>();
        for (Resume r : resumes) {
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("id", r.getId());
            item.put("filename", r.getFilename());
            item.put("full_name", r.getFullName());
            item.put("created_at", PyTime.format(r.getCreatedAt()));
            resumeItems.add(item);
        }

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("stats", stats);
        out.put("recent_activity", recentActivity(now));
        out.put("recent_emails", recentEmails);
        out.put("followups", followups);
        out.put("strategy_mix", strategyMix());
        out.put("weekly_activity", weeklyActivity(now));
        out.put("recent_contacts", recentContactItems);
        out.put("resumes", resumeItems);
        out.put("generated_at", PyTime.format(now));
        return out;
    }

    private static long toLong(Object v) {
        if (v == null) return 0;
        if (v instanceof Number n) return n.longValue();
        try { return Long.parseLong(String.valueOf(v).trim()); } catch (Exception e) { return 0; }
    }
}
