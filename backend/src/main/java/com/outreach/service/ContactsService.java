package com.outreach.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.outreach.common.ApiException;
import com.outreach.common.Helpers;
import com.outreach.common.JsonUtil;
import com.outreach.common.PyTime;
import com.outreach.entity.Contact;
import com.outreach.mapper.ContactMapper;
import com.outreach.mapper.EmailRecordMapper;
import lombok.RequiredArgsConstructor;
import org.apache.commons.csv.CSVFormat;
import org.apache.commons.csv.CSVParser;
import org.apache.commons.csv.CSVRecord;
import org.apache.poi.ss.usermodel.Cell;
import org.apache.poi.ss.usermodel.DataFormatter;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.ss.usermodel.Workbook;
import org.apache.poi.ss.usermodel.WorkbookFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.io.ByteArrayInputStream;
import java.io.StringReader;
import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/** Port of services/contacts.py: duplicates, merge, import. */
@Service
@RequiredArgsConstructor
public class ContactsService {
    public static final String MERGE_SEPARATOR = "\n---\n";
    private static final String EMAIL_EXISTS = "Contact with this email already exists";

    private final ContactMapper contactMapper;
    private final EmailRecordMapper emailRecordMapper;
    private final JsonUtil json;

    // ------------------------------------------------------------------
    // Serialization
    // ------------------------------------------------------------------

    /** ContactResponse shape (create / get / update / merge). */
    public Map<String, Object> contactResponse(Contact c) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("name", c.getName());
        m.put("title", c.getTitle());
        m.put("email", c.getEmail());
        m.put("phone", c.getPhone());
        m.put("company", c.getCompany());
        m.put("company_website", c.getCompanyWebsite());
        m.put("linkedin_url", c.getLinkedinUrl());
        m.put("category", c.categoryValue());
        m.put("tags", c.getTags());
        m.put("notes", c.getNotes());
        m.put("id", c.getId());
        m.put("created_at", PyTime.format(c.getCreatedAt()));
        m.put("updated_at", PyTime.format(c.getUpdatedAt()));
        return m;
    }

    /** List item shape for GET /api/contacts. */
    public Map<String, Object> listItem(Contact c) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", c.getId());
        m.put("name", c.getName());
        m.put("title", c.getTitle());
        m.put("email", c.getEmail());
        m.put("phone", c.getPhone());
        m.put("company", c.getCompany());
        m.put("company_website", c.getCompanyWebsite());
        m.put("linkedin_url", c.getLinkedinUrl());
        m.put("category", c.categoryValue());
        m.put("tags", c.getTags());
        m.put("notes", c.getNotes());
        m.put("last_contacted_at", PyTime.format(c.getLastContactedAt()));
        m.put("is_demo", c.getIsDemo() != null && c.getIsDemo() != 0);
        m.put("created_at", PyTime.format(c.getCreatedAt()));
        m.put("updated_at", PyTime.format(c.getUpdatedAt()));
        return m;
    }

    // ------------------------------------------------------------------
    // CRUD
    // ------------------------------------------------------------------

    @Transactional
    public Contact create(Contact contact) {
        String email = Helpers.normalizeEmail(contact.getEmail());
        if (contactMapper.selectByEmailLower(email) != null) {
            throw ApiException.badRequest(EMAIL_EXISTS);
        }
        LocalDateTime now = LocalDateTime.now();
        contact.setEmail(email);
        contact.setCategory(contact.getCategory() == null ? "general" : contact.getCategory().toLowerCase());
        contact.setIsDemo(0);
        contact.setCreatedAt(now);
        contact.setUpdatedAt(now);
        contactMapper.insert(contact);
        return contactMapper.selectById(contact.getId());
    }

    @Transactional
    public Contact update(int id, Map<String, Object> fields) {
        Contact contact = contactMapper.selectById(id);
        if (contact == null) throw ApiException.notFound("Contact not found");

        if (fields.containsKey("email")) {
            String email = Helpers.normalizeEmail(String.valueOf(fields.get("email")));
            if (contactMapper.selectByEmailLowerExclude(email, id) != null) {
                throw ApiException.badRequest(EMAIL_EXISTS);
            }
            fields.put("email", email);
        }
        if (fields.containsKey("category") && fields.get("category") != null) {
            fields.put("category", String.valueOf(fields.get("category")).toLowerCase());
        }
        if (fields.isEmpty()) return contact;
        fields.put("updated_at", LocalDateTime.now());
        contactMapper.updateSelective(id, fields);
        return contactMapper.selectById(id);
    }

    @Transactional
    public void delete(int id) {
        Contact contact = contactMapper.selectById(id);
        if (contact == null) throw ApiException.notFound("Contact not found");
        emailRecordMapper.deleteByContactId(id);
        contactMapper.deleteById(id);
    }

    // ------------------------------------------------------------------
    // Stats
    // ------------------------------------------------------------------

    public Map<String, Object> stats() {
        long total = contactMapper.countNonDemo();
        long companies = contactMapper.countDistinctCompanies();

        Map<String, Object> byCategory = new LinkedHashMap<>();
        for (Map<String, Object> row : contactMapper.countByCategory()) {
            Object cat = row.get("category");
            String key = cat == null ? "" : String.valueOf(cat).toLowerCase();
            byCategory.put(key, toInt(row.get("count")));
        }
        List<Map<String, Object>> top = new ArrayList<>();
        for (Map<String, Object> row : contactMapper.topCompanies()) {
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("company", row.get("company"));
            item.put("count", toInt(row.get("count")));
            top.add(item);
        }
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("total", total);
        out.put("companies", companies);
        out.put("by_category", byCategory);
        out.put("top_companies", top);
        return out;
    }

    // ------------------------------------------------------------------
    // Duplicates
    // ------------------------------------------------------------------

    public List<Map<String, Object>> duplicateGroups() {
        List<Map<String, Object>> groups = new ArrayList<>();
        for (Map<String, Object> row : contactMapper.duplicateEmails()) {
            String email = row.get("email") == null ? "" : String.valueOf(row.get("email"));
            List<Contact> contacts = contactMapper.listByEmailLower(email);
            List<Map<String, Object>> items = new ArrayList<>();
            for (Contact c : contacts) {
                Map<String, Object> item = new LinkedHashMap<>();
                item.put("id", c.getId());
                item.put("name", c.getName());
                item.put("company", c.getCompany());
                item.put("category", c.categoryValue());
                item.put("is_demo", c.getIsDemo() != null && c.getIsDemo() != 0);
                item.put("created_at", PyTime.format(c.getCreatedAt()));
                items.add(item);
            }
            Map<String, Object> group = new LinkedHashMap<>();
            group.put("email", email);
            group.put("count", contacts.size());
            group.put("contacts", items);
            groups.add(group);
        }
        return groups;
    }

    public List<Map<String, Object>> similarNameGroups(int limit) {
        List<Contact> contacts = contactMapper.listAll(0);
        Map<String, List<Contact>> buckets = new LinkedHashMap<>();
        for (Contact c : contacts) {
            String nameKey = normalizeName(c.getName());
            if (nameKey.isEmpty()) continue;
            String companyKey = c.getCompany() == null ? "" : c.getCompany().trim().toLowerCase();
            buckets.computeIfAbsent(nameKey + "\u0000" + companyKey, k -> new ArrayList<>()).add(c);
        }
        List<Map<String, Object>> groups = new ArrayList<>();
        for (List<Contact> items : buckets.values()) {
            if (items.size() < 2) continue;
            Map<String, Object> group = new LinkedHashMap<>();
            group.put("name", items.get(0).getName());
            group.put("company", items.get(0).getCompany());
            group.put("reason", "姓名与公司相同但邮箱不同");
            List<Map<String, Object>> rows = new ArrayList<>();
            for (Contact c : items) {
                Map<String, Object> item = new LinkedHashMap<>();
                item.put("id", c.getId());
                item.put("name", c.getName());
                item.put("email", c.getEmail());
                item.put("company", c.getCompany());
                item.put("category", c.categoryValue());
                rows.add(item);
            }
            group.put("contacts", rows);
            groups.add(group);
            if (groups.size() >= limit) break;
        }
        return groups;
    }

    private static String normalizeName(String name) {
        if (name == null) return "";
        return name.replaceAll("\\s+", "").toLowerCase();
    }

    // ------------------------------------------------------------------
    // Merge
    // ------------------------------------------------------------------

    private static String mergeTags(String... values) {
        List<String> seen = new ArrayList<>();
        for (String value : values) {
            if (value == null) continue;
            for (String part : value.split(",", -1)) {
                String tag = part.trim();
                if (!tag.isEmpty() && !seen.contains(tag)) seen.add(tag);
            }
        }
        return seen.isEmpty() ? null : String.join(",", seen);
    }

    private static String mergeNotes(String... values) {
        List<String> unique = new ArrayList<>();
        for (String value : values) {
            if (value == null || value.trim().isEmpty()) continue;
            String part = value.trim();
            if (!unique.contains(part)) unique.add(part);
        }
        return unique.isEmpty() ? null : String.join(MERGE_SEPARATOR, unique);
    }

    private static List<Integer> loadMergedFrom(String raw) {
        List<Integer> out = new ArrayList<>();
        if (raw == null || raw.isBlank()) return out;
        try {
            Object parsed = new ObjectMapper().readValue(raw, Object.class);
            if (parsed instanceof List<?> list) {
                for (Object item : list) {
                    if (item instanceof Number n && !(item instanceof Double) && !(item instanceof Float)) {
                        if (n.longValue() >= 0) out.add(n.intValue());
                    } else if (item instanceof String s && s.matches("\\d+")) {
                        try { out.add(Integer.parseInt(s)); } catch (NumberFormatException ignored) {}
                    }
                }
            }
        } catch (Exception ignored) { }
        return out;
    }

    private static boolean isBlank(String s) { return s == null || s.isEmpty(); }

    @Transactional
    public Map<String, Object> merge(int keepId, List<Integer> rawMergeIds) {
        Contact keep = contactMapper.selectById(keepId);
        if (keep == null) throw ApiException.badRequest("保留的联系人不存在");

        List<Integer> mergeIds = new ArrayList<>();
        for (Integer mid : rawMergeIds) {
            if (mid != null && mid != keepId) mergeIds.add(mid);
        }
        if (mergeIds.isEmpty()) throw ApiException.badRequest("请选择至少一个要合并的联系人");

        List<Contact> others = new ArrayList<>();
        Set<Integer> found = new HashSet<>();
        for (Integer mid : mergeIds) {
            Contact c = contactMapper.selectById(mid);
            if (c != null && found.add(mid)) others.add(c);
        }
        Set<Integer> wanted = new LinkedHashSet<>(mergeIds);
        if (found.size() != wanted.size()) throw ApiException.badRequest("部分要合并的联系人不存在");
        others.sort(Comparator.comparing(Contact::getId));

        String keepEmail = Helpers.normalizeEmail(keep.getEmail());
        for (Contact other : others) {
            if (!Helpers.normalizeEmail(other.getEmail()).equals(keepEmail)) {
                throw ApiException.badRequest(
                        "邮箱不一致，不能合并：" + other.getEmail() + " ≠ " + keep.getEmail());
            }
            boolean oDemo = other.getIsDemo() != null && other.getIsDemo() != 0;
            boolean kDemo = keep.getIsDemo() != null && keep.getIsDemo() != 0;
            if (oDemo != kDemo) throw ApiException.badRequest("演示联系人与真实联系人不能合并");
        }

        // name: longer non-empty wins
        for (Contact other : others) {
            String on = other.getName() == null ? "" : other.getName().trim();
            String kn = keep.getName() == null ? "" : keep.getName().trim();
            if (on.length() > kn.length()) keep.setName(other.getName());
        }

        // company: non-empty; tie -> smaller id
        List<Contact> all = new ArrayList<>();
        all.add(keep);
        all.addAll(others);
        all.sort(Comparator.comparing(Contact::getId));
        for (Contact c : all) {
            if (c.getCompany() != null && !c.getCompany().trim().isEmpty()) {
                keep.setCompany(c.getCompany().trim());
                break;
            }
        }

        // company link
        if (keep.getCompanyId() == null) {
            for (Contact other : others) {
                if (other.getCompanyId() != null) {
                    keep.setCompanyId(other.getCompanyId());
                    break;
                }
            }
        }

        // category: first non-GENERAL
        String keepCat = keep.getCategory() == null ? null : keep.getCategory().toLowerCase();
        if (keepCat == null || "general".equals(keepCat)) {
            for (Contact other : others) {
                String oc = other.getCategory() == null ? null : other.getCategory().toLowerCase();
                if (oc != null && !"general".equals(oc)) {
                    keep.setCategory(oc);
                    break;
                }
            }
        }

        List<String> tags = new ArrayList<>();
        tags.add(keep.getTags());
        for (Contact other : others) tags.add(other.getTags());
        keep.setTags(mergeTags(tags.toArray(new String[0])));

        List<String> notes = new ArrayList<>();
        notes.add(keep.getNotes());
        for (Contact other : others) notes.add(other.getNotes());
        keep.setNotes(mergeNotes(notes.toArray(new String[0])));

        for (String field : List.of("title", "phone", "companyWebsite", "linkedinUrl")) {
            if (isBlank(getField(keep, field))) {
                for (Contact other : others) {
                    String val = getField(other, field);
                    if (!isBlank(val)) {
                        setField(keep, field, val);
                        break;
                    }
                }
            }
        }

        for (Contact other : others) {
            if (other.getLastContactedAt() != null
                    && (keep.getLastContactedAt() == null
                    || other.getLastContactedAt().isAfter(keep.getLastContactedAt()))) {
                keep.setLastContactedAt(other.getLastContactedAt());
            }
        }

        long moved = 0;
        for (Contact other : others) {
            moved += contactMapper.moveEmailRecords(other.getId(), keep.getId());
        }

        Set<Integer> provenance = new java.util.TreeSet<>(loadMergedFrom(keep.getMergedFrom()));
        for (Contact other : others) {
            provenance.add(other.getId());
            provenance.addAll(loadMergedFrom(other.getMergedFrom()));
        }
        StringBuilder sb = new StringBuilder("[");
        int i = 0;
        for (Integer pid : provenance) {
            if (i++ > 0) sb.append(", ");
            sb.append(pid);
        }
        sb.append("]");
        keep.setMergedFrom(sb.toString());
        keep.setUpdatedAt(LocalDateTime.now());
        contactMapper.updateFields(keep);

        for (Contact other : others) {
            contactMapper.deleteById(other.getId());
        }

        Contact fresh = contactMapper.selectById(keep.getId());
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("contact_id", fresh.getId());
        out.put("merged_ids", mergeIds);
        out.put("moved_records", (int) moved);
        out.put("contact", contactResponse(fresh));
        return out;
    }

    private static String getField(Contact c, String field) {
        return switch (field) {
            case "title" -> c.getTitle();
            case "phone" -> c.getPhone();
            case "companyWebsite" -> c.getCompanyWebsite();
            case "linkedinUrl" -> c.getLinkedinUrl();
            default -> null;
        };
    }

    private static void setField(Contact c, String field, String value) {
        switch (field) {
            case "title" -> c.setTitle(value);
            case "phone" -> c.setPhone(value);
            case "companyWebsite" -> c.setCompanyWebsite(value);
            case "linkedinUrl" -> c.setLinkedinUrl(value);
            default -> { }
        }
    }

    // ------------------------------------------------------------------
    // Import
    // ------------------------------------------------------------------

    private static final Map<String, String> CATEGORY_ALIASES = new HashMap<>();
    static {
        CATEGORY_ALIASES.put("recruiter", "recruiter");
        CATEGORY_ALIASES.put("hr", "recruiter");
        CATEGORY_ALIASES.put("招聘", "recruiter");
        CATEGORY_ALIASES.put("hiring_manager", "hiring_manager");
        CATEGORY_ALIASES.put("hiring manager", "hiring_manager");
        CATEGORY_ALIASES.put("hm", "hiring_manager");
        CATEGORY_ALIASES.put("用人经理", "hiring_manager");
        CATEGORY_ALIASES.put("referral", "referral");
        CATEGORY_ALIASES.put("内推", "referral");
        CATEGORY_ALIASES.put("general", "general");
        CATEGORY_ALIASES.put("其他", "general");
    }

    private static String parseCategory(String value) {
        String key = value == null ? "" : value.trim().toLowerCase();
        return CATEGORY_ALIASES.getOrDefault(key, "general");
    }

    /** Parse CSV / JSON / XLSX bytes into raw dict rows. Throws RuntimeException on parse failure. */
    public List<Map<String, Object>> parseImport(String filename, byte[] content) {
        String name = filename == null ? "" : filename.toLowerCase();
        if (name.endsWith(".json")) {
            String text = Helpers.decodeUtf8(content);
            Object data;
            try {
                data = new ObjectMapper().readValue(text, Object.class);
            } catch (Exception e) {
                throw new IllegalArgumentException(e.getMessage() == null ? "JSON 解析失败" : e.getMessage());
            }
            if (data instanceof Map<?, ?> map) {
                Object contacts = map.get("contacts");
                Object items = map.get("items");
                Object nested = isTruthy(contacts) ? contacts : (isTruthy(items) ? items : List.of());
                if (nested instanceof List<?>) {
                    data = nested;
                } else if (nested instanceof Map<?, ?>) {
                    // Python iterates the dict's keys (strings) -> no dict rows survive.
                    data = List.of();
                } else if (nested instanceof String) {
                    data = List.of();
                } else if (nested instanceof Number || nested instanceof Boolean) {
                    throw new IllegalArgumentException("'" + (nested instanceof Boolean ? "bool" : "int") + "' object is not iterable");
                }
            }
            if (!(data instanceof List<?>)) {
                if (data instanceof Map<?, ?> || data instanceof String) {
                    data = List.of();
                } else {
                    throw new IllegalArgumentException("object is not iterable");
                }
            }
            if (!(data instanceof List<?> list)) {
                throw new IllegalArgumentException("JSON 文件应为数组或包含 contacts/items 数组");
            }
            List<Map<String, Object>> rows = new ArrayList<>();
            for (Object item : list) {
                if (item instanceof Map<?, ?> m) {
                    Map<String, Object> row = new LinkedHashMap<>();
                    for (Map.Entry<?, ?> e : m.entrySet()) {
                        row.put(e.getKey() == null ? null : String.valueOf(e.getKey()), e.getValue());
                    }
                    rows.add(row);
                }
            }
            return rows;
        }
        if (name.endsWith(".xlsx") || name.endsWith(".xlsm")) {
            return parseXlsx(content, true);
        }
        String text = new String(content, StandardCharsets.UTF_8);
        text = Helpers.stripBom(text);
        try (CSVParser parser = CSVFormat.DEFAULT.parse(new StringReader(text))) {
            List<CSVRecord> records = parser.getRecords();
            if (records.isEmpty()) return new ArrayList<>();
            CSVRecord headerRecord = records.get(0);
            List<String> header = new ArrayList<>();
            for (int i = 0; i < headerRecord.size(); i++) header.add(headerRecord.get(i));
            List<Map<String, Object>> rows = new ArrayList<>();
            for (int r = 1; r < records.size(); r++) {
                CSVRecord rec = records.get(r);
                if (rec.size() == 0) continue;
                Map<String, Object> row = new LinkedHashMap<>();
                for (int i = 0; i < header.size(); i++) {
                    String value = i < rec.size() ? rec.get(i) : null;
                    row.put(header.get(i), value);
                }
                // Extra cells beyond header are keyed None in Python's DictReader.
                if (rec.size() > header.size()) {
                    List<String> rest = new ArrayList<>();
                    for (int i = header.size(); i < rec.size(); i++) rest.add(rec.get(i));
                    row.put(null, rest);
                }
                rows.add(row);
            }
            return rows;
        } catch (Exception e) {
            throw new IllegalArgumentException(e.getMessage() == null ? "CSV 解析失败" : e.getMessage());
        }
    }

    /** Shared by contacts import: read the first sheet, first row header, cells as strings. */
    static List<Map<String, Object>> parseXlsx(byte[] content, boolean lowerHeaderNone) {
        try (Workbook wb = WorkbookFactory.create(new ByteArrayInputStream(content))) {
            if (wb.getNumberOfSheets() == 0) return new ArrayList<>();
            Sheet sheet = wb.getSheetAt(0);
            DataFormatter fmt = new DataFormatter();
            Row headerRow = sheet.getRow(0);
            if (headerRow == null) return new ArrayList<>();
            int lastCell = Math.max(headerRow.getLastCellNum(), 0);
            List<String> header = new ArrayList<>();
            for (int i = 0; i < lastCell; i++) {
                Cell cell = headerRow.getCell(i);
                header.add(cell == null ? "" : cellString(cell, fmt).trim());
            }
            List<Map<String, Object>> rows = new ArrayList<>();
            int lastRow = sheet.getLastRowNum();
            for (int r = 1; r <= lastRow; r++) {
                Row row = sheet.getRow(r);
                Map<String, Object> item = new LinkedHashMap<>();
                boolean any = false;
                for (int c = 0; c < header.size(); c++) {
                    String key = header.get(c);
                    if (key == null || key.isEmpty()) continue;
                    Cell cell = row == null ? null : row.getCell(c);
                    String value = cell == null ? null : cellString(cell, fmt);
                    if (value != null && !value.isEmpty()) any = true;
                    item.put(key, value);
                }
                if (row == null && !any) continue;
                rows.add(item);
            }
            return rows;
        } catch (Exception e) {
            throw new IllegalArgumentException(e.getMessage() == null ? "Excel 解析失败" : e.getMessage());
        }
    }

    private static String cellString(Cell cell, DataFormatter fmt) {
        try {
            return fmt.formatCellValue(cell);
        } catch (Exception e) {
            return "";
        }
    }

    private static boolean isTruthy(Object value) {
        if (value == null) return false;
        if (value instanceof Boolean b) return b;
        if (value instanceof String s) return !s.isEmpty();
        if (value instanceof List<?> l) return !l.isEmpty();
        if (value instanceof Map<?, ?> m) return !m.isEmpty();
        if (value instanceof Number n) return n.doubleValue() != 0;
        return true;
    }

    private static String strVal(Object value) {
        if (value == null) return "";
        if (value instanceof String s) return s.trim().isEmpty() ? "" : s;
        return String.valueOf(value);
    }

    private static String textOf(Map<String, Object> row, String field) {
        Object value = row.get(field);
        if (value == null) return null;
        if (value instanceof Boolean b) return b ? "True" : "False";
        String s = String.valueOf(value).trim();
        return s.isEmpty() ? null : s;
    }

    @Transactional
    public Map<String, Object> importContacts(List<Map<String, Object>> rows) {
        int created = 0;
        int updated = 0;
        int skipped = 0;
        List<Map<String, Object>> errors = new ArrayList<>();
        LocalDateTime now = LocalDateTime.now();

        int index = 0;
        for (Map<String, Object> raw : rows) {
            index++;
            Map<String, Object> row = new LinkedHashMap<>();
            if (raw != null) {
                for (Map.Entry<String, Object> e : raw.entrySet()) {
                    if (e.getKey() == null) continue;
                    row.put(String.valueOf(e.getKey()).trim().toLowerCase(), e.getValue());
                }
            }
            Object emailRaw = row.get("email");
            String email = Helpers.normalizeEmail(emailRaw == null ? "" : String.valueOf(emailRaw));
            Object nameRaw = row.get("name");
            String name = nameRaw == null ? "" : String.valueOf(nameRaw).trim();

            if (email.isEmpty() || !Helpers.isValidEmail(email)) {
                Map<String, Object> err = new LinkedHashMap<>();
                err.put("row", index);
                err.put("reason", "邮箱无效");
                errors.add(err);
                continue;
            }
            if (name.isEmpty()) {
                Map<String, Object> err = new LinkedHashMap<>();
                err.put("row", index);
                err.put("reason", "姓名为空");
                err.put("email", email);
                errors.add(err);
                continue;
            }

            Contact existing = contactMapper.selectByEmailLower(email);
            if (existing != null) {
                boolean changed = false;
                for (String field : List.of("name", "title", "phone", "company", "company_website", "linkedin_url", "notes")) {
                    String value = textOf(row, field);
                    if (value != null && isBlankField(existing, field)) {
                        if ("name".equals(field)) value = value.length() > 100 ? value.substring(0, 100) : value;
                        setContactField(existing, field, value);
                        changed = true;
                    }
                }
                String tags = textOf(row, "tags");
                if (tags != null) {
                    String merged = mergeTags(existing.getTags(), tags);
                    if (!java.util.Objects.equals(merged, existing.getTags())) {
                        existing.setTags(merged);
                        changed = true;
                    }
                }
                if (changed) {
                    existing.setUpdatedAt(now);
                    contactMapper.updateFields(existing);
                    updated++;
                } else {
                    skipped++;
                }
                continue;
            }

            Contact contact = new Contact();
            contact.setName(name.length() > 100 ? name.substring(0, 100) : name);
            contact.setTitle(textOf(row, "title"));
            contact.setEmail(email);
            contact.setPhone(textOf(row, "phone"));
            contact.setCompany(textOf(row, "company"));
            contact.setCompanyWebsite(textOf(row, "company_website"));
            contact.setLinkedinUrl(textOf(row, "linkedin_url"));
            contact.setCategory(parseCategory(textOf(row, "category")));
            contact.setTags(textOf(row, "tags"));
            contact.setNotes(textOf(row, "notes"));
            contact.setIsDemo(0);
            contact.setCreatedAt(now);
            contact.setUpdatedAt(now);
            contactMapper.insert(contact);
            created++;
        }

        List<Map<String, Object>> errorPage = errors.size() > 50 ? new ArrayList<>(errors.subList(0, 50)) : errors;
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("created", created);
        out.put("updated", updated);
        out.put("skipped", skipped);
        out.put("errors", errorPage);
        out.put("error_count", errors.size());
        return out;
    }

    private static boolean isBlankField(Contact c, String field) {
        String v = switch (field) {
            case "name" -> c.getName();
            case "title" -> c.getTitle();
            case "phone" -> c.getPhone();
            case "company" -> c.getCompany();
            case "company_website" -> c.getCompanyWebsite();
            case "linkedin_url" -> c.getLinkedinUrl();
            case "notes" -> c.getNotes();
            default -> null;
        };
        return v == null || v.isEmpty();
    }

    private static void setContactField(Contact c, String field, String value) {
        switch (field) {
            case "name" -> c.setName(value);
            case "title" -> c.setTitle(value);
            case "phone" -> c.setPhone(value);
            case "company" -> c.setCompany(value);
            case "company_website" -> c.setCompanyWebsite(value);
            case "linkedin_url" -> c.setLinkedinUrl(value);
            case "notes" -> c.setNotes(value);
            default -> { }
        }
    }

    private static int toInt(Object v) {
        if (v == null) return 0;
        if (v instanceof Number n) return n.intValue();
        try { return Integer.parseInt(String.valueOf(v).trim()); } catch (Exception e) { return 0; }
    }
}
