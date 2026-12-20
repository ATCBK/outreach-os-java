package com.outreach.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.outreach.common.Helpers;
import com.outreach.entity.Company;
import com.outreach.mapper.CompanyMapper;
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
import java.nio.ByteBuffer;
import java.nio.charset.CharacterCodingException;
import java.nio.charset.Charset;
import java.nio.charset.CodingErrorAction;
import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Port of services/company_importer.py (xlsx / csv / tsv / json). */
@Service
@RequiredArgsConstructor
public class CompanyImportService {
    private static final Map<String, List<String>> COLUMN_ALIASES = new LinkedHashMap<>();
    static {
        COLUMN_ALIASES.put("name", List.of("name", "company", "company_name", "公司", "公司名", "公司名称", "企业名称"));
        COLUMN_ALIASES.put("website", List.of("website", "url", "homepage", "官网", "网站", "网址", "公司官网"));
        COLUMN_ALIASES.put("email", List.of("email", "email_address", "邮箱", "电子邮箱", "招聘邮箱", "投递邮箱", "邮箱地址"));
        COLUMN_ALIASES.put("city", List.of("city", "location", "城市", "所在城市", "地区"));
        COLUMN_ALIASES.put("description", List.of("description", "desc", "business", "描述", "业务描述", "公司描述", "简介", "主营业务", "业务"));
        COLUMN_ALIASES.put("funding_stage", List.of("funding_stage", "funding", "round", "融资", "融资阶段", "融资轮次"));
        COLUMN_ALIASES.put("company_size", List.of("company_size", "size", "scale", "公司规模", "规模", "人员规模"));
        COLUMN_ALIASES.put("priority", List.of("priority", "tier", "优先级", "级别"));
        COLUMN_ALIASES.put("notes", List.of("notes", "note", "remark", "备注", "说明"));
        COLUMN_ALIASES.put("source", List.of("source", "来源", "渠道"));
    }

    private static final Map<String, Integer> MAX_LENGTHS = new LinkedHashMap<>();
    static {
        MAX_LENGTHS.put("name", 200);
        MAX_LENGTHS.put("website", 500);
        MAX_LENGTHS.put("email", 200);
        MAX_LENGTHS.put("city", 100);
        MAX_LENGTHS.put("funding_stage", 100);
        MAX_LENGTHS.put("company_size", 100);
        MAX_LENGTHS.put("source", 200);
    }

    private static final Map<String, String> ALIAS_LOOKUP = new HashMap<>();
    static {
        for (Map.Entry<String, List<String>> e : COLUMN_ALIASES.entrySet()) {
            for (String alias : e.getValue()) {
                ALIAS_LOOKUP.put(normalizeHeader(alias), e.getKey());
            }
        }
    }

    private static final Pattern DIGITS = Pattern.compile("\\d+");

    private final CompanyMapper companyMapper;

    private static String normalizeHeader(Object value) {
        return String.valueOf(value).trim().toLowerCase()
                .replace("﻿", "")
                .replace(" ", "_");
    }

    private static String cleanCell(Object value) {
        if (value == null) return "";
        String text = String.valueOf(value).trim();
        String lower = text.toLowerCase();
        if (lower.equals("nan") || lower.equals("none") || lower.equals("null")
                || lower.equals("nat") || lower.equals("<na>")) {
            return "";
        }
        return text;
    }

    private static String clean(Object value, String field) {
        String text = cleanCell(value);
        if (text.isEmpty()) return null;
        Integer limit = MAX_LENGTHS.get(field);
        if (limit != null && text.length() > limit) text = text.substring(0, limit);
        return text;
    }

    private static Integer parsePriority(Object value) {
        String text = cleanCell(value);
        if (text.isEmpty()) return null;
        Matcher m = DIGITS.matcher(text);
        if (!m.find()) return null;
        try {
            int number = Integer.parseInt(m.group(0));
            return number > 0 ? number : null;
        } catch (NumberFormatException e) {
            return null;
        }
    }

    private static String decodeStrict(byte[] content, Charset charset) throws CharacterCodingException {
        return charset.newDecoder()
                .onMalformedInput(CodingErrorAction.REPORT)
                .onUnmappableCharacter(CodingErrorAction.REPORT)
                .decode(ByteBuffer.wrap(content))
                .toString();
    }

    private static String readCsv(byte[] content, char sep) {
        Charset[] charsets = {StandardCharsets.UTF_8, Charset.forName("GB18030"), Charset.forName("GBK"), StandardCharsets.ISO_8859_1};
        Exception lastError = null;
        for (Charset cs : charsets) {
            try {
                String text = decodeStrict(content, cs);
                if (!text.isEmpty() && text.charAt(0) == '﻿') text = text.substring(1);
                return text;
            } catch (CharacterCodingException e) {
                lastError = e;
            }
        }
        throw new IllegalArgumentException("无法解析文件编码：" + (lastError == null ? "" : lastError.getMessage()));
    }

    private static List<Map<String, Object>> parseCsv(String text, char sep) {
        List<Map<String, Object>> rows = new ArrayList<>();
        CSVFormat format = CSVFormat.DEFAULT.builder()
                .setDelimiter(sep)
                .setQuote('"')
                .build();
        try (CSVParser parser = format.parse(new StringReader(text))) {
            List<CSVRecord> records = parser.getRecords();
            if (records.isEmpty()) return rows;
            CSVRecord headerRec = records.get(0);
            List<String> header = new ArrayList<>();
            for (int i = 0; i < headerRec.size(); i++) header.add(headerRec.get(i));
            for (int r = 1; r < records.size(); r++) {
                CSVRecord rec = records.get(r);
                Map<String, Object> row = new LinkedHashMap<>();
                for (int i = 0; i < header.size(); i++) {
                    String val = i < rec.size() ? rec.get(i) : "";
                    row.put(header.get(i), val);
                }
                rows.add(row);
            }
        } catch (Exception e) {
            throw new IllegalArgumentException(e.getMessage() == null ? "CSV 解析失败" : e.getMessage());
        }
        return rows;
    }

    private static List<Map<String, Object>> readXlsx(byte[] content) {
        List<Map<String, Object>> rows = new ArrayList<>();
        try (Workbook wb = WorkbookFactory.create(new ByteArrayInputStream(content))) {
            if (wb.getNumberOfSheets() == 0) return rows;
            Sheet sheet = wb.getSheetAt(0);
            Row headerRow = sheet.getRow(0);
            if (headerRow == null) return rows;
            DataFormatter fmt = new DataFormatter();
            int cols = Math.max(headerRow.getLastCellNum(), 0);
            List<String> header = new ArrayList<>();
            for (int i = 0; i < cols; i++) {
                Cell cell = headerRow.getCell(i);
                header.add(cell == null ? "" : fmt.formatCellValue(cell));
            }
            int lastRow = sheet.getLastRowNum();
            for (int r = 1; r <= lastRow; r++) {
                Row row = sheet.getRow(r);
                Map<String, Object> item = new LinkedHashMap<>();
                boolean any = false;
                for (int c = 0; c < cols; c++) {
                    Cell cell = row == null ? null : row.getCell(c);
                    String value = cell == null ? "" : fmt.formatCellValue(cell);
                    if (!value.trim().isEmpty()) any = true;
                    item.put(header.get(c), value);
                }
                if (!any) continue;
                rows.add(item);
            }
        } catch (Exception e) {
            throw new IllegalArgumentException("无法解析 Excel 文件：" + (e.getMessage() == null ? e.getClass().getSimpleName() : e.getMessage()));
        }
        return rows;
    }

    private static List<Map<String, Object>> readJson(byte[] content) {
        String text;
        try {
            text = decodeStrict(content, StandardCharsets.UTF_8);
        } catch (CharacterCodingException e) {
            // Python content.decode("utf-8-sig") throws; wrap as parse failure
            throw new IllegalArgumentException("无法解析 JSON 文件：" + e.getMessage());
        }
        if (!text.isEmpty() && text.charAt(0) == '﻿') text = text.substring(1);
        Object data;
        try {
            data = new ObjectMapper().readValue(text, Object.class);
        } catch (Exception e) {
            throw new IllegalArgumentException("无法解析 JSON 文件：" + (e.getMessage() == null ? e.getClass().getSimpleName() : e.getMessage()));
        }
        if (data instanceof Map<?, ?> map) {
            for (String key : List.of("companies", "data", "items", "rows")) {
                if (map.get(key) instanceof List<?> l) {
                    data = l;
                    break;
                }
            }
        }
        if (!(data instanceof List<?> list)) {
            throw new IllegalArgumentException("JSON 文件应为公司数组，或包含 companies/data 数组");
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

    private static List<Map<String, Object>> readRows(byte[] content, String filename) {
        String extension = "";
        int dot = filename.lastIndexOf('.');
        if (dot >= 0) extension = filename.substring(dot + 1).toLowerCase();

        if (extension.equals("xlsx") || extension.equals("xlsm") || extension.equals("xls")) {
            return readXlsx(content);
        }
        if (extension.equals("csv") || extension.equals("tsv")) {
            char sep = extension.equals("tsv") ? '\t' : ',';
            return parseCsv(readCsv(content, sep), sep);
        }
        if (extension.equals("json")) {
            return readJson(content);
        }
        throw new IllegalArgumentException("仅支持 xlsx、csv、tsv、json 格式");
    }

    private static Map<String, Object> mappedRow(Map<String, Object> row) {
        Map<String, Object> mapped = new LinkedHashMap<>();
        if (row == null) return mapped;
        for (Map.Entry<String, Object> e : row.entrySet()) {
            String field = ALIAS_LOOKUP.get(normalizeHeader(e.getKey()));
            if (field != null && !mapped.containsKey(field)) {
                mapped.put(field, e.getValue());
            }
        }
        return mapped;
    }

    private static boolean hasText(Object value) {
        return value != null && !String.valueOf(value).trim().isEmpty();
    }

    private static Map<String, Object> buildValues(Map<String, Object> mapped, String defaultSource) {
        Map<String, Object> values = new LinkedHashMap<>();
        for (String field : MAX_LENGTHS.keySet()) {
            String cleaned = clean(mapped.get(field), field);
            if (cleaned != null && !cleaned.isEmpty()) values.put(field, cleaned);
        }
        Integer priority = parsePriority(mapped.get("priority"));
        if (priority != null) values.put("priority", priority);
        String notes = cleanCell(mapped.get("notes"));
        if (!notes.isEmpty()) values.put("notes", notes);
        if (!values.containsKey("source")) values.put("source", defaultSource);
        return values;
    }

    @Transactional
    public Map<String, Object> importCompanies(byte[] content, String filename) {
        List<Map<String, Object>> rows = readRows(content, filename);
        String defaultSource = ("import:" + filename);
        if (defaultSource.length() > 200) defaultSource = defaultSource.substring(0, 200);

        int imported = 0;
        int updated = 0;
        int skipped = 0;
        int total = rows.size();
        LocalDateTime now = LocalDateTime.now();

        for (Map<String, Object> rawRow : rows) {
            Map<String, Object> mapped = mappedRow(rawRow);
            String name = clean(mapped.get("name"), "name");
            if (name == null || name.isEmpty()) {
                skipped++;
                continue;
            }

            Map<String, Object> values = buildValues(mapped, defaultSource);
            Object rawEmail = values.get("email");
            if (rawEmail != null && !String.valueOf(rawEmail).trim().isEmpty()) {
                String email = Helpers.normalizeEmail(String.valueOf(rawEmail));
                if (Helpers.isValidEmail(email)) values.put("email", email);
                else values.remove("email");
            }

            Company existing = companyMapper.selectByNameLower(name.toLowerCase());
            if (existing == null) {
                Company company = new Company();
                company.setName(name);
                company.setWebsite(strVal(values.get("website")));
                company.setEmail(strVal(values.get("email")));
                company.setCity(strVal(values.get("city")));
                company.setDescription(strVal(values.get("description")));
                company.setFundingStage(strVal(values.get("funding_stage")));
                company.setCompanySize(strVal(values.get("company_size")));
                company.setPriority(values.get("priority") instanceof Integer i ? i : null);
                company.setNotes(strVal(values.get("notes")));
                company.setSource(strVal(values.get("source")));
                company.setCategory(null);
                company.setAnalysis(null);
                company.setIsDemo(0);
                company.setCreatedAt(now);
                company.setUpdatedAt(now);
                companyMapper.insert(company);
                imported++;
                continue;
            }

            boolean changed = false;
            Map<String, Object> fields = new LinkedHashMap<>();
            for (Map.Entry<String, Object> e : values.entrySet()) {
                String field = e.getKey();
                Object value = e.getValue();
                if ("name".equals(field)) continue;
                if (!hasText(value)) continue;
                if (!hasText(getExistingField(existing, field))) {
                    fields.put(field, value);
                    changed = true;
                }
            }
            if (changed) {
                fields.put("updated_at", now);
                companyMapper.updateSelective(existing.getId(), fields);
                updated++;
            } else {
                skipped++;
            }
        }

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("imported", imported);
        out.put("updated", updated);
        out.put("skipped", skipped);
        out.put("total", total);
        return out;
    }

    private static String strVal(Object v) {
        if (v == null) return null;
        if (v instanceof Integer i) return String.valueOf(i);
        String s = String.valueOf(v);
        return s.isEmpty() ? null : s;
    }

    private static String getExistingField(Company c, String field) {
        return switch (field) {
            case "website" -> c.getWebsite();
            case "email" -> c.getEmail();
            case "city" -> c.getCity();
            case "description" -> c.getDescription();
            case "funding_stage" -> c.getFundingStage();
            case "company_size" -> c.getCompanySize();
            case "priority" -> c.getPriority() == null ? null : String.valueOf(c.getPriority());
            case "notes" -> c.getNotes();
            case "source" -> c.getSource();
            default -> null;
        };
    }
}
