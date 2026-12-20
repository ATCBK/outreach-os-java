package com.outreach.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.outreach.common.JsonUtil;
import com.outreach.entity.Company;
import com.outreach.entity.Contact;
import com.outreach.entity.EmailRecord;
import com.outreach.entity.EmailTemplate;
import com.outreach.entity.Resume;
import com.outreach.mapper.CompanyMapper;
import com.outreach.mapper.ContactMapper;
import com.outreach.mapper.EmailRecordMapper;
import com.outreach.mapper.EmailTemplateMapper;
import com.outreach.mapper.ResumeMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** Port of services/export.py: emails / contacts / companies / resumes -> CSV (UTF-8 BOM) or JSON. */
@Service
@RequiredArgsConstructor
public class ExportService {
    public static final List<String> EXPORT_TYPES = List.of("emails", "contacts", "companies", "resumes");

    private final EmailRecordMapper emailRecordMapper;
    private final ContactMapper contactMapper;
    private final CompanyMapper companyMapper;
    private final ResumeMapper resumeMapper;
    private final EmailTemplateMapper templateMapper;
    private final JsonUtil json;

    public static class ExportResult {
        public final byte[] content;
        public final String mediaType;
        public final String filename;

        public ExportResult(byte[] content, String mediaType, String filename) {
            this.content = content;
            this.mediaType = mediaType;
            this.filename = filename;
        }
    }

    private static String fmt(Object value) {
        if (value == null) return "";
        if (value instanceof LocalDateTime dt) {
            String base = dt.format(java.time.format.DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss"));
            int micro = dt.getNano() / 1000;
            if (micro == 0) return base;
            return base + "." + String.format("%06d", micro);
        }
        return String.valueOf(value);
    }

    private static String fmtStr(String value) { return value == null ? "" : value; }

    /** Ordered (key, label) pairs. */
    private static Map<String, String> columns(String... keyLabelPairs) {
        Map<String, String> m = new LinkedHashMap<>();
        for (int i = 0; i + 1 < keyLabelPairs.length; i += 2) m.put(keyLabelPairs[i], keyLabelPairs[i + 1]);
        return m;
    }

    // ------------------------------------------------------------------
    // Row builders
    // ------------------------------------------------------------------

    private List<Map<String, Object>> emailRows(boolean includeDemo) {
        Map<Integer, Contact> contactMap = new HashMap<>();
        for (Contact c : contactMapper.listAll(null)) contactMap.put(c.getId(), c);
        Map<Integer, EmailTemplate> templateMap = new HashMap<>();
        for (EmailTemplate t : templateMapper.listAll()) templateMap.put(t.getId(), t);
        List<EmailRecord> records = emailRecordMapper.listRecent(Integer.MAX_VALUE, includeDemo ? null : 0);
        List<Map<String, Object>> rows = new ArrayList<>();
        for (EmailRecord record : records) {
            Contact contact = record.getContactId() == null ? null : contactMap.get(record.getContactId());
            EmailTemplate template = record.getTemplateId() == null ? null : templateMap.get(record.getTemplateId());
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("id", record.getId());
            row.put("contact_name", contact != null ? fmtStr(contact.getName()) : "");
            row.put("contact_email", contact != null ? fmtStr(contact.getEmail()) : "");
            row.put("contact_company", contact != null ? fmtStr(contact.getCompany()) : "");
            row.put("subject", record.getSubject());
            row.put("body", record.getBody());
            row.put("template_name", template != null ? fmtStr(template.getName()) : "");
            row.put("template_type", template != null && template.getTemplateType() != null ? template.getTemplateType() : "");
            row.put("delivery", EmailStatusService.deliveryView(record.getStatus()));
            row.put("reply", EmailStatusService.replyView(record.getStatus()));
            row.put("status", record.statusValue());
            row.put("sent_at", fmt(record.getSentAt()));
            row.put("reply_received_at", fmt(record.getReplyReceivedAt()));
            row.put("followed_up_at", fmt(record.getFollowedUpAt()));
            row.put("is_follow_up", record.getIsFollowUp() != null && record.getIsFollowUp() != 0 ? 1 : 0);
            row.put("send_error", fmt(record.getSendError()));
            row.put("created_at", fmt(record.getCreatedAt()));
            rows.add(row);
        }
        return rows;
    }

    private List<Map<String, Object>> contactRows(boolean includeDemo) {
        List<Contact> contacts = contactMapper.listAll(includeDemo ? null : 0);
        List<Map<String, Object>> rows = new ArrayList<>();
        for (Contact contact : contacts) {
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("id", contact.getId());
            row.put("name", contact.getName());
            row.put("title", fmt(contact.getTitle()));
            row.put("email", contact.getEmail());
            row.put("phone", fmt(contact.getPhone()));
            row.put("company", fmt(contact.getCompany()));
            row.put("company_website", fmt(contact.getCompanyWebsite()));
            row.put("linkedin_url", fmt(contact.getLinkedinUrl()));
            row.put("category", contact.categoryValue());
            row.put("tags", fmt(contact.getTags()));
            row.put("notes", fmt(contact.getNotes()));
            row.put("last_contacted_at", fmt(contact.getLastContactedAt()));
            row.put("created_at", fmt(contact.getCreatedAt()));
            rows.add(row);
        }
        return rows;
    }

    private List<Map<String, Object>> companyRows(boolean includeDemo) {
        long count = companyMapper.countFiltered(null, null, null, null, null, includeDemo);
        List<Company> companies = companyMapper.listFiltered(
                null, null, null, null, null, includeDemo, 0, (int) Math.min(count, Integer.MAX_VALUE));
        List<Map<String, Object>> rows = new ArrayList<>();
        for (Company company : companies) {
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("id", company.getId());
            row.put("name", company.getName());
            row.put("website", fmt(company.getWebsite()));
            row.put("email", fmt(company.getEmail()));
            row.put("city", fmt(company.getCity()));
            row.put("category", fmt(company.getCategory()));
            row.put("priority", fmt(company.getPriority()));
            row.put("funding_stage", fmt(company.getFundingStage()));
            row.put("company_size", fmt(company.getCompanySize()));
            row.put("description", fmt(company.getDescription()));
            row.put("source", fmt(company.getSource()));
            row.put("created_at", fmt(company.getCreatedAt()));
            rows.add(row);
        }
        return rows;
    }

    private List<Map<String, Object>> resumeRows(boolean includeDemo) {
        List<Resume> resumes = resumeMapper.listRecent(Integer.MAX_VALUE, includeDemo ? null : 0);
        List<Map<String, Object>> rows = new ArrayList<>();
        for (Resume resume : resumes) {
            List<String> skills = new ArrayList<>();
            String raw = resume.getSkills();
            if (raw != null && !raw.isBlank()) {
                Object parsed = json.parse(raw);
                if (parsed instanceof List<?> list) {
                    for (Object item : list) skills.add(item == null ? "None" : String.valueOf(item));
                } else if (parsed instanceof String s) {
                    skills.add(s);
                } else {
                    skills.add(raw);
                }
            }
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("id", resume.getId());
            row.put("filename", resume.getFilename());
            row.put("full_name", fmt(resume.getFullName()));
            row.put("email", fmt(resume.getEmail()));
            row.put("phone", fmt(resume.getPhone()));
            row.put("summary", fmt(resume.getSummary()));
            row.put("skills", String.join(", ", skills));
            row.put("created_at", fmt(resume.getCreatedAt()));
            rows.add(row);
        }
        return rows;
    }

    private Map<String, String> columnsFor(String exportType) {
        return switch (exportType) {
            case "emails" -> columns(
                    "id", "ID",
                    "contact_name", "联系人",
                    "contact_email", "邮箱",
                    "contact_company", "公司",
                    "subject", "主题",
                    "body", "正文",
                    "template_name", "模板",
                    "template_type", "模板类型",
                    "delivery", "送达状态",
                    "reply", "回复状态",
                    "status", "状态",
                    "sent_at", "发送时间",
                    "reply_received_at", "回复时间",
                    "followed_up_at", "跟进时间",
                    "is_follow_up", "是否跟进",
                    "send_error", "错误",
                    "created_at", "创建时间");
            case "contacts" -> columns(
                    "id", "ID",
                    "name", "姓名",
                    "title", "职位",
                    "email", "邮箱",
                    "phone", "电话",
                    "company", "公司",
                    "company_website", "公司官网",
                    "linkedin_url", "LinkedIn",
                    "category", "分类",
                    "tags", "标签",
                    "notes", "备注",
                    "last_contacted_at", "最近联系",
                    "created_at", "创建时间");
            case "companies" -> columns(
                    "id", "ID",
                    "name", "公司",
                    "website", "官网",
                    "email", "邮箱",
                    "city", "城市",
                    "category", "分类",
                    "priority", "优先级",
                    "funding_stage", "融资阶段",
                    "company_size", "规模",
                    "description", "描述",
                    "source", "来源",
                    "created_at", "创建时间");
            case "resumes" -> columns(
                    "id", "ID",
                    "filename", "文件名",
                    "full_name", "姓名",
                    "email", "邮箱",
                    "phone", "电话",
                    "summary", "简介",
                    "skills", "技能",
                    "created_at", "创建时间");
            default -> new LinkedHashMap<>();
        };
    }

    private List<Map<String, Object>> rowsFor(String exportType, boolean includeDemo) {
        return switch (exportType) {
            case "emails" -> emailRows(includeDemo);
            case "contacts" -> contactRows(includeDemo);
            case "companies" -> companyRows(includeDemo);
            case "resumes" -> resumeRows(includeDemo);
            default -> new ArrayList<>();
        };
    }

    // ------------------------------------------------------------------
    // Renderers
    // ------------------------------------------------------------------

    private static String csvEscape(String value) {
        if (value == null) return "";
        boolean needQuote = value.indexOf(',') >= 0 || value.indexOf('"') >= 0
                || value.indexOf('\r') >= 0 || value.indexOf('\n') >= 0;
        if (needQuote) return "\"" + value.replace("\"", "\"\"") + "\"";
        return value;
    }

    public static byte[] toCsv(Map<String, String> columns, List<Map<String, Object>> rows) {
        StringBuilder sb = new StringBuilder("﻿");
        List<String> header = new ArrayList<>();
        for (String label : columns.values()) header.add(csvEscape(label));
        sb.append(String.join(",", header)).append("\r\n");
        for (Map<String, Object> row : rows) {
            List<String> cells = new ArrayList<>();
            for (String key : columns.keySet()) cells.add(csvEscape(fmt(row.get(key))));
            sb.append(String.join(",", cells)).append("\r\n");
        }
        return sb.toString().getBytes(StandardCharsets.UTF_8);
    }

    public byte[] toJson(Map<String, String> columns, List<Map<String, Object>> rows) {
        // Mimic Python json.dumps(payload, ensure_ascii=False, indent=2).
        if (rows.isEmpty()) return "[]".getBytes(StandardCharsets.UTF_8);
        ObjectMapper mapper = json.mapper();
        StringBuilder sb = new StringBuilder();
        sb.append("[\n");
        List<String> keys = new ArrayList<>(columns.keySet());
        for (int i = 0; i < rows.size(); i++) {
            Map<String, Object> row = rows.get(i);
            sb.append("  {\n");
            for (int k = 0; k < keys.size(); k++) {
                String key = keys.get(k);
                Object value = row.get(key);
                String encodedKey;
                String encodedValue;
                try {
                    encodedKey = mapper.writeValueAsString(key);
                    encodedValue = value == null ? "null" : mapper.writeValueAsString(value);
                } catch (Exception e) {
                    throw new RuntimeException(e);
                }
                sb.append("    ").append(encodedKey).append(": ").append(encodedValue);
                if (k < keys.size() - 1) sb.append(",");
                sb.append("\n");
            }
            sb.append("  }");
            if (i < rows.size() - 1) sb.append(",");
            sb.append("\n");
        }
        sb.append("]");
        return sb.toString().getBytes(StandardCharsets.UTF_8);
    }

    public ExportResult export(String exportType, String format, boolean includeDemo) {
        Map<String, String> columns = columnsFor(exportType);
        List<Map<String, Object>> rows = rowsFor(exportType, includeDemo);
        if ("csv".equals(format)) {
            return new ExportResult(toCsv(columns, rows), "text/csv; charset=utf-8", exportType + ".csv");
        }
        return new ExportResult(toJson(columns, rows), "application/json; charset=utf-8", exportType + ".json");
    }
}
