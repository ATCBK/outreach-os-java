package com.outreach.web;

import com.outreach.common.JsonUtil;
import com.outreach.entity.Contact;
import com.outreach.entity.EmailRecord;
import com.outreach.entity.EmailTemplate;
import com.outreach.entity.Profile;
import com.outreach.entity.Resume;
import com.outreach.mapper.CampaignMapper;
import com.outreach.mapper.ContactMapper;
import com.outreach.mapper.EmailRecordMapper;
import com.outreach.mapper.EmailTemplateMapper;
import com.outreach.mapper.ResumeMapper;
import com.outreach.service.EmailGeneratorService;
import com.outreach.service.SeedingService;
import lombok.RequiredArgsConstructor;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/** Port of api/dev.py: idempotent demo data seed / cleanup (spec §4.5). */
@RestController
@RequestMapping("/api/dev")
@RequiredArgsConstructor
public class DevController {
    private static final String DEMO_MARKER = "demo";

    private static final List<Map<String, Object>> DEMO_CONTACTS = List.of(
            contact("林晓", "招聘负责人", "demo1@example.com", "澜舟智研", "recruiter", "demo,HR", "demo 演示数据：虚构的招聘负责人。"),
            contact("周牧", "CTO", "demo2@example.com", "方寸智能", "hiring_manager", "demo,CTO", "demo 演示数据：虚构的技术负责人。"),
            contact("陈知远", "创始人 & CEO", "demo3@example.com", "光年 Agent", "referral", "demo,创始人", "demo 演示数据：虚构的创业公司创始人。"),
            contact("苏晚", "Agent 架构师", "demo4@example.com", "云栖机器人", "general", "demo,架构师", "demo 演示数据：虚构的 Agent 架构师。"),
            contact("顾临", "技术总监", "demo5@example.com", "拾光科技", "hiring_manager", "demo,技术总监", "demo 演示数据：虚构的技术总监。"),
            contact("何一舟", "研发负责人", "demo6@example.com", "北辰数据", "general", "demo,研发", "demo 演示数据：虚构的研发负责人。")
    );

    private static final List<Map<String, Object>> DEMO_RESUMES = List.of(
            resume("滕昌保-AI Agent 研发.pdf",
                    "人工智能专业 2028 届学生，专注 AI Agent 工程与多智能体协同。",
                    List.of("Python", "Agent 执行链路", "Tool Calling", "Failure Recovery", "RAG", "多智能体协同"),
                    List.of(
                            exp("科大讯飞", "智能体开发实习", "参与智能体执行链路与工具调用相关开发。"),
                            exp("企业级 Agent 平台", "核心研发", "参与异常恢复、多智能体协同等模块研发。")),
                    List.of(edu("信阳学院", "人工智能", "2028"))),
            resume("滕昌保-通用研发.pdf",
                    "人工智能专业 2028 届学生，具备后端开发与 AI 应用开发经验。",
                    List.of("Python", "FastAPI", "SQLAlchemy", "RAG", "LLM 应用开发"),
                    List.of(exp("科大讯飞", "智能体开发实习", "参与智能体相关功能开发与联调。")),
                    List.of(edu("信阳学院", "人工智能", "2028")))
    );

    private static final List<Map<String, Object>> DEMO_EMAILS = List.of(
            email("demo1@example.com", "A", "AI Agent 研发实习咨询｜2028届", "draft", 1, 0, null, null, null),
            email("demo2@example.com", "B", "关于 AI Agent 研发方向，想向您请教", "generated", 0, 2, null, null, null),
            email("demo3@example.com", "B", "关于 Agent 产品研发，想向您请教", "draft", 1, 0, null, null, null),
            email("demo4@example.com", "C", "关于 Agent 工程实践，想向您请教", "sent", 9, 0, 8, null, varsC()),
            email("demo6@example.com", "F", "一名 AI Agent 开发者的请教与交流", "replied", 7, 0, 6, 3, null)
    );

    private static Map<String, Object> contact(String name, String title, String email, String company,
                                               String category, String tags, String notes) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("name", name);
        m.put("title", title);
        m.put("email", email);
        m.put("company", company);
        m.put("category", category);
        m.put("tags", tags);
        m.put("notes", notes);
        return m;
    }

    private static Map<String, Object> exp(String company, String role, String description) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("company", company);
        m.put("role", role);
        m.put("description", description);
        return m;
    }

    private static Map<String, Object> edu(String school, String major, String graduationYear) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("school", school);
        m.put("major", major);
        m.put("graduation_year", graduationYear);
        return m;
    }

    private static Map<String, Object> resume(String filename, String summary, List<String> skills,
                                              List<Map<String, Object>> experience,
                                              List<Map<String, Object>> education) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("filename", filename);
        m.put("summary", summary);
        m.put("skills", skills);
        m.put("experience", experience);
        m.put("education", education);
        return m;
    }

    private static Map<String, Object> email(String contactEmail, String strategy, String subject, String status,
                                             int createdDaysAgo, int createdHoursAgo, Integer sentDaysAgo,
                                             Integer replyDaysAgo, Map<String, Object> variables) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("contact_email", contactEmail);
        m.put("strategy", strategy);
        m.put("subject", subject);
        m.put("status", status);
        m.put("created_days_ago", createdDaysAgo);
        m.put("created_hours_ago", createdHoursAgo);
        m.put("sent_days_ago", sentDaysAgo);
        m.put("reply_days_ago", replyDaysAgo);
        m.put("variables", variables);
        return m;
    }

    private static Map<String, Object> varsC() {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("specific_article", "（演示）《Agent 执行链路中的 Failure Recovery》");
        m.put("specific_view", "把异常恢复拆成重试、降级与人工接管三层");
        m.put("specific_question", "在多工具调用场景下，你们如何做幂等与超时控制？");
        return m;
    }

    private final ContactMapper contactMapper;
    private final ResumeMapper resumeMapper;
    private final EmailTemplateMapper emailTemplateMapper;
    private final EmailRecordMapper emailRecordMapper;
    private final CampaignMapper campaignMapper;
    private final EmailGeneratorService emailGeneratorService;
    private final SeedingService seedingService;
    private final JsonUtil json;

    private static String str(Object v) { return v == null ? "" : String.valueOf(v); }

    private static LocalDateTime dt(int days, int hours) {
        return LocalDateTime.now().minusDays(days).minusHours(hours);
    }

    private Map<String, Object> profileInfo() {
        Profile profile = seedingService.ensureProfile();
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("full_name", profile.getFullName());
        m.put("school", profile.getSchool());
        m.put("github_url", profile.getGithubUrl());
        m.put("email", profile.getEmail());
        m.put("phone", profile.getPhone());
        m.put("signature", profile.getSignature());
        return m;
    }

    private EmailTemplate templateByStrategy(String strategyCode) {
        for (EmailTemplate t : emailTemplateMapper.listAll()) {
            if (strategyCode.equals(t.getStrategyType()) && t.getIsActive() != null && t.getIsActive() == 1) {
                return t;
            }
        }
        return null;
    }

    private String fallbackBody(Map<String, Object> profileInfo) {
        String name = str(profileInfo.get("full_name"));
        if (name.isEmpty()) name = "滕昌保";
        return "您好！\n\n"
                + "我是" + name + "，2028届人工智能专业学生，"
                + "想与您交流 AI Agent 研发实习机会。\n\n"
                + "感谢阅读！\n\n"
                + name + "\n"
                + "GitHub：" + str(profileInfo.get("github_url"));
    }

    @SuppressWarnings("unchecked")
    private String renderDemoBody(EmailTemplate template, Contact contact, Map<String, Object> profileInfo,
                                  Map<String, Object> variables) {
        String fallback = fallbackBody(profileInfo);
        if (template == null) return fallback;
        try {
            Map<String, Object> contactInfo = new LinkedHashMap<>();
            contactInfo.put("name", contact.getName());
            contactInfo.put("title", contact.getTitle());
            contactInfo.put("company", contact.getCompany());
            contactInfo.put("email", contact.getEmail());
            Map<String, Object> vars = variables == null ? new LinkedHashMap<String, Object>() : variables;
            Map<String, String> rendered = emailGeneratorService.generateEmail(
                    template.getSubjectTemplate(), template.getBodyTemplate(),
                    vars, contactInfo, null, profileInfo);
            String body = rendered == null ? null : rendered.get("body");
            return body == null || body.isEmpty() ? fallback : body;
        } catch (Exception e) {
            return fallback;
        }
    }

    private int seedDemoContacts(Map<String, Contact> contactsByEmail) {
        int created = 0;
        LocalDateTime now = LocalDateTime.now();
        for (Map<String, Object> spec : DEMO_CONTACTS) {
            String email = str(spec.get("email"));
            Contact contact = contactMapper.selectByEmailLower(email.toLowerCase(Locale.ROOT));
            if (contact == null) {
                Contact c = new Contact();
                c.setName(str(spec.get("name")));
                c.setTitle(str(spec.get("title")));
                c.setEmail(email);
                c.setCompany(str(spec.get("company")));
                c.setCategory(str(spec.get("category")));
                c.setTags(str(spec.get("tags")));
                c.setNotes(str(spec.get("notes")));
                c.setIsDemo(1);
                c.setCreatedAt(now);
                c.setUpdatedAt(now);
                contactMapper.insert(c);
                contact = c;
                created++;
            }
            contactsByEmail.put(email, contact);
        }
        return created;
    }

    private int seedDemoResumes() {
        int created = 0;
        List<Resume> existing = resumeMapper.listAll();
        LocalDateTime now = LocalDateTime.now();
        for (Map<String, Object> spec : DEMO_RESUMES) {
            String filename = str(spec.get("filename"));
            boolean exists = false;
            for (Resume r : existing) {
                if (filename.equals(r.getFilename()) && "".equals(r.getFilePath())) {
                    exists = true;
                    break;
                }
            }
            if (exists) continue;

            Map<String, Object> parsedData = new LinkedHashMap<>();
            parsedData.put("full_name", "滕昌保");
            parsedData.put("email", "");
            parsedData.put("phone", "");
            parsedData.put("summary", spec.get("summary"));
            parsedData.put("skills", spec.get("skills"));
            parsedData.put("experience", spec.get("experience"));
            parsedData.put("education", spec.get("education"));

            Resume r = new Resume();
            r.setFilename(filename);
            r.setFilePath("");
            r.setFileSize(0);
            r.setParsedData(json.toJson(parsedData));
            r.setFullName("滕昌保");
            r.setEmail("");
            r.setPhone("");
            r.setSummary(str(spec.get("summary")));
            r.setSkills(json.toJson(spec.get("skills")));
            r.setExperience(json.toJson(spec.get("experience")));
            r.setEducation(json.toJson(spec.get("education")));
            r.setIsDemo(1);
            r.setCreatedAt(now);
            r.setUpdatedAt(now);
            resumeMapper.insert(r);
            created++;
        }
        return created;
    }

    @SuppressWarnings("unchecked")
    private int seedDemoEmails(Map<String, Contact> contactsByEmail, Map<String, Object> profileInfo) {
        int created = 0;
        List<EmailRecord> existingRecords = emailRecordMapper.listAll();
        LocalDateTime now = LocalDateTime.now();

        for (Map<String, Object> spec : DEMO_EMAILS) {
            Contact contact = contactsByEmail.get(str(spec.get("contact_email")));
            if (contact == null) continue;

            String subject = str(spec.get("subject"));
            boolean exists = false;
            for (EmailRecord r : existingRecords) {
                if (contact.getId() != null && contact.getId().equals(r.getContactId()) && subject.equals(r.getSubject())) {
                    exists = true;
                    break;
                }
            }
            if (exists) continue;

            EmailTemplate template = templateByStrategy(str(spec.get("strategy")));
            String body = renderDemoBody(template, contact, profileInfo, (Map<String, Object>) spec.get("variables"));

            EmailRecord record = new EmailRecord();
            record.setContactId(contact.getId());
            record.setTemplateId(template == null ? null : template.getId());
            record.setSubject(subject);
            record.setBody(body);
            record.setStatus(str(spec.get("status")).toLowerCase(Locale.ROOT));
            record.setAiEnhanced(0);
            record.setNotes("demo 演示数据");
            record.setIsDemo(1);
            record.setSource("demo");
            record.setIsFollowUp(0);
            record.setCreatedAt(dt((Integer) spec.get("created_days_ago"), (Integer) spec.get("created_hours_ago")));
            record.setUpdatedAt(now);
            if (spec.get("sent_days_ago") != null) {
                record.setSentAt(dt((Integer) spec.get("sent_days_ago"), 0));
            }
            if (spec.get("reply_days_ago") != null) {
                record.setReplyReceivedAt(dt((Integer) spec.get("reply_days_ago"), 0));
            }
            emailRecordMapper.insert(record);
            created++;
        }
        return created;
    }

    @PostMapping("/seed-demo")
    @Transactional
    public Map<String, Object> seedDemo() {
        Map<String, Object> profileInfo = profileInfo();

        Map<String, Contact> contactsByEmail = new LinkedHashMap<>();
        int createdContacts = seedDemoContacts(contactsByEmail);
        int createdResumes = seedDemoResumes();
        int createdEmails = seedDemoEmails(contactsByEmail, profileInfo);

        int totalCreated = createdContacts + createdResumes + createdEmails;
        Map<String, Object> counts = new LinkedHashMap<>();
        counts.put("contacts", createdContacts);
        counts.put("resumes", createdResumes);
        counts.put("emails", createdEmails);

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("message", totalCreated > 0 ? "演示数据已写入" : "演示数据已存在");
        out.put("counts", counts);
        return out;
    }

    @DeleteMapping("/demo-data")
    @Transactional
    public Map<String, Object> deleteDemo() {
        // Demo contacts: is_demo=1 OR legacy heuristic (demo*@example.com + "demo" tag).
        List<Contact> demoContacts = new ArrayList<>();
        for (Contact c : contactMapper.listAllRows()) {
            boolean isDemo = c.getIsDemo() != null && c.getIsDemo() == 1;
            String emailLower = c.getEmail() == null ? "" : c.getEmail().toLowerCase(Locale.ROOT);
            String tagsLower = c.getTags() == null ? "" : c.getTags().toLowerCase(Locale.ROOT);
            boolean legacy = emailLower.matches("demo.*@example\\.com") && tagsLower.contains(DEMO_MARKER);
            if (isDemo || legacy) demoContacts.add(c);
        }

        int deletedEmails = 0;
        int deletedContacts = 0;
        if (!demoContacts.isEmpty()) {
            for (Contact c : demoContacts) {
                if (c.getId() != null) deletedEmails += emailRecordMapper.deleteByContactId(c.getId());
            }
            for (Contact c : demoContacts) {
                if (c.getId() != null) deletedContacts += contactMapper.deleteById(c.getId());
            }
        }

        // Demo resumes: is_demo=1 OR (file_path="" AND filename LIKE "滕昌保-%").
        List<Integer> demoResumeIds = new ArrayList<>();
        for (Resume r : resumeMapper.listAll()) {
            boolean isDemo = r.getIsDemo() != null && r.getIsDemo() == 1;
            boolean legacy = "".equals(r.getFilePath()) && r.getFilename() != null && r.getFilename().startsWith("滕昌保-");
            if (isDemo || legacy) demoResumeIds.add(r.getId());
        }
        int deletedResumes = 0;
        for (Integer resumeId : demoResumeIds) {
            emailRecordMapper.clearResume(resumeId);
            campaignMapper.clearResume(resumeId);
            deletedResumes += resumeMapper.deleteById(resumeId);
        }

        // Demo emails not tied to a demo contact (e.g. follow-ups) go too.
        for (EmailRecord r : emailRecordMapper.listAll()) {
            if (r.getIsDemo() != null && r.getIsDemo() == 1) {
                deletedEmails += emailRecordMapper.deleteById(r.getId());
            }
        }

        Map<String, Object> deleted = new LinkedHashMap<>();
        deleted.put("contacts", deletedContacts);
        deleted.put("emails", deletedEmails);
        deleted.put("resumes", deletedResumes);

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("message", "演示数据已删除");
        out.put("deleted", deleted);
        return out;
    }
}
