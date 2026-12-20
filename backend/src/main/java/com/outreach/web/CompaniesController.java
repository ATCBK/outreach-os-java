package com.outreach.web;

import com.outreach.common.ApiException;
import com.outreach.common.Helpers;
import com.outreach.common.JsonUtil;
import com.outreach.common.PyTime;
import com.outreach.config.OutreachProperties;
import com.outreach.entity.Company;
import com.outreach.mapper.CompanyMapper;
import com.outreach.mapper.ContactMapper;
import com.outreach.service.CompanyAnalyzerService;
import com.outreach.service.CompanyImportService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/companies")
@RequiredArgsConstructor
public class CompaniesController {
    private static final String NAME_EXISTS_DETAIL = "公司名称已存在";

    private final CompanyMapper companyMapper;
    private final ContactMapper contactMapper;
    private final CompanyImportService importService;
    private final CompanyAnalyzerService analyzerService;
    private final JsonUtil json;
    private final OutreachProperties props;

    // ------------------------------------------------------------------
    // Serialization
    // ------------------------------------------------------------------

    private Map<String, Object> payload(Company c) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("name", c.getName());
        m.put("website", c.getWebsite());
        m.put("email", c.getEmail());
        m.put("city", c.getCity());
        m.put("description", c.getDescription());
        m.put("funding_stage", c.getFundingStage());
        m.put("company_size", c.getCompanySize());
        m.put("priority", c.getPriority());
        m.put("notes", c.getNotes());
        m.put("source", c.getSource());
        m.put("category", c.getCategory());
        m.put("id", c.getId());
        m.put("is_demo", c.getIsDemo() != null && c.getIsDemo() != 0);
        m.put("analysis", analysisObject(c.getAnalysis()));
        m.put("created_at", PyTime.format(c.getCreatedAt()));
        m.put("updated_at", PyTime.format(c.getUpdatedAt()));
        return m;
    }

    private Object analysisObject(String raw) {
        if (raw == null || raw.isBlank()) return null;
        Object parsed = json.parse(raw);
        return parsed == null ? null : parsed;
    }

    private Company getOr404(int id) {
        Company company = companyMapper.selectById(id);
        if (company == null) throw ApiException.notFound("Company not found");
        return company;
    }

    // ------------------------------------------------------------------
    // List / stats
    // ------------------------------------------------------------------

    @GetMapping("")
    public Map<String, Object> list(
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(name = "page_size", defaultValue = "20") int pageSize,
            @RequestParam(required = false) String search,
            @RequestParam(required = false) String city,
            @RequestParam(required = false) Integer priority,
            @RequestParam(name = "has_email", required = false) Boolean hasEmail,
            @RequestParam(required = false) String category,
            @RequestParam(name = "include_demo", defaultValue = "true") boolean includeDemo) {
        if (page < 1) throw ApiException.unprocessable("请求参数格式不正确");
        if (pageSize < 1 || pageSize > 500) throw ApiException.unprocessable("请求参数格式不正确");
        String q = search == null ? null : search.trim();
        if (q != null && q.isEmpty()) q = null;
        String cat = category == null || category.isEmpty() ? null : category;
        long total = companyMapper.countFiltered(q, city, priority, hasEmail, cat, includeDemo);
        int offset = (page - 1) * pageSize;
        List<Company> rows = companyMapper.listFiltered(q, city, priority, hasEmail, cat, includeDemo, offset, pageSize);
        List<Map<String, Object>> items = new ArrayList<>();
        for (Company c : rows) items.add(payload(c));
        return Helpers.pagination(items, total, page, pageSize);
    }

    @GetMapping("/stats")
    public Map<String, Object> stats() {
        long total = companyMapper.countNonDemo();
        long withEmail = companyMapper.countWithEmail();
        long uncategorized = companyMapper.countUncategorized();
        List<Map<String, Object>> categories = new ArrayList<>();
        for (Map<String, Object> row : companyMapper.countByCategory()) {
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("category", row.get("category"));
            item.put("count", toLong(row.get("count")));
            categories.add(item);
        }
        List<Map<String, Object>> cities = new ArrayList<>();
        for (Map<String, Object> row : companyMapper.countByCity()) {
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("city", row.get("city"));
            item.put("count", toLong(row.get("count")));
            cities.add(item);
        }
        List<Map<String, Object>> priorities = new ArrayList<>();
        for (Map<String, Object> row : companyMapper.countByPriority()) {
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("priority", row.get("priority") instanceof Number n ? n.intValue() : row.get("priority"));
            item.put("count", toLong(row.get("count")));
            priorities.add(item);
        }
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("total", total);
        out.put("with_email", withEmail);
        out.put("uncategorized", uncategorized);
        out.put("categories", categories);
        out.put("cities", cities);
        out.put("priorities", priorities);
        return out;
    }

    // ------------------------------------------------------------------
    // Import
    // ------------------------------------------------------------------

    @PostMapping("/import")
    public Map<String, Object> importFile(@RequestParam(name = "file", required = false) MultipartFile file) {
        if (file == null) throw ApiException.unprocessable("请求参数校验失败");
        String filename = file.getOriginalFilename() == null ? "" : file.getOriginalFilename();
        if (filename.isEmpty()) throw ApiException.badRequest("缺少文件名");
        byte[] content;
        try {
            content = file.getBytes();
        } catch (IOException e) {
            throw ApiException.badRequest("文件内容为空");
        }
        long maxSize = props.getMaxUploadSize();
        if (content.length > maxSize) {
            throw ApiException.badRequest("文件不能超过 " + (maxSize / (1024 * 1024)) + "MB");
        }
        if (content.length == 0) throw ApiException.badRequest("文件内容为空");
        try {
            return importService.importCompanies(content, filename);
        } catch (IllegalArgumentException e) {
            throw ApiException.badRequest(e.getMessage() == null ? "导入失败，请检查文件格式" : e.getMessage());
        } catch (Exception e) {
            throw ApiException.badRequest("导入失败，请检查文件格式");
        }
    }

    // ------------------------------------------------------------------
    // CRUD
    // ------------------------------------------------------------------

    @PostMapping("")
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Object> create(@RequestBody(required = false) Map<String, Object> payload) {
        if (payload == null) throw ApiException.unprocessable("请求参数校验失败");
        Object nameRaw = payload.get("name");
        if (nameRaw == null) throw ApiException.unprocessable("name: 不能为空");
        String rawName = String.valueOf(nameRaw);
        if (rawName.length() < 1) throw ApiException.unprocessable("name: 不能为空");
        if (rawName.length() > 200) throw ApiException.unprocessable("name: 长度不能超过 200");
        String name = rawName.trim();
        if (name.isEmpty()) throw ApiException.badRequest("公司名称不能为空");
        if (companyMapper.selectByNameLower(name.toLowerCase()) != null) {
            throw ApiException.badRequest(NAME_EXISTS_DETAIL);
        }
        Company company = new Company();
        company.setName(name);
        company.setWebsite(optStr(payload.get("website"), 500, "website"));
        company.setEmail(validateEmail(payload.get("email")));
        company.setCity(optStr(payload.get("city"), 100, "city"));
        company.setDescription(optStr(payload.get("description"), null, "description"));
        company.setFundingStage(optStr(payload.get("funding_stage"), 100, "funding_stage"));
        company.setCompanySize(optStr(payload.get("company_size"), 100, "company_size"));
        company.setPriority(parsePriority(payload.get("priority")));
        company.setNotes(optStr(payload.get("notes"), null, "notes"));
        Object sourceRaw = payload.get("source");
        String source = sourceRaw == null ? "" : String.valueOf(sourceRaw).trim();
        if (source.isEmpty()) source = "manual";
        if (source.length() > 200) throw ApiException.unprocessable("source: 长度不能超过 200");
        company.setSource(source);
        company.setCategory(optStr(payload.get("category"), 50, "category"));
        company.setAnalysis(null);
        company.setIsDemo(0);
        LocalDateTime now = LocalDateTime.now();
        company.setCreatedAt(now);
        company.setUpdatedAt(now);
        companyMapper.insert(company);
        return payload(companyMapper.selectById(company.getId()));
    }

    @GetMapping("/{companyId}")
    public Map<String, Object> get(@PathVariable int companyId) {
        return payload(getOr404(companyId));
    }

    @PutMapping("/{companyId}")
    public Map<String, Object> update(@PathVariable int companyId, @RequestBody(required = false) Map<String, Object> payload) {
        if (payload == null) throw ApiException.unprocessable("请求参数校验失败");
        Company company = getOr404(companyId);
        Map<String, Object> fields = new LinkedHashMap<>();

        if (payload.containsKey("name") && payload.get("name") != null) {
            String name = String.valueOf(payload.get("name")).trim();
            if (name.isEmpty()) throw ApiException.badRequest("公司名称不能为空");
            if (name.length() > 200) throw ApiException.unprocessable("name: 长度不能超过 200");
            Company existing = companyMapper.selectByNameLower(name.toLowerCase());
            if (existing != null && !existing.getId().equals(companyId)) {
                throw ApiException.badRequest(NAME_EXISTS_DETAIL);
            }
            fields.put("name", name);
        }
        if (payload.containsKey("email")) {
            Object emailVal = payload.get("email");
            fields.put("email", validateEmail(emailVal));
        }
        if (payload.containsKey("website")) fields.put("website", optStr(payload.get("website"), 500, "website"));
        if (payload.containsKey("city")) fields.put("city", optStr(payload.get("city"), 100, "city"));
        if (payload.containsKey("description")) fields.put("description", optStr(payload.get("description"), null, "description"));
        if (payload.containsKey("funding_stage")) fields.put("funding_stage", optStr(payload.get("funding_stage"), 100, "funding_stage"));
        if (payload.containsKey("company_size")) fields.put("company_size", optStr(payload.get("company_size"), 100, "company_size"));
        if (payload.containsKey("priority")) fields.put("priority", parsePriority(payload.get("priority")));
        if (payload.containsKey("notes")) fields.put("notes", optStr(payload.get("notes"), null, "notes"));
        if (payload.containsKey("source")) fields.put("source", optStr(payload.get("source"), 200, "source"));
        if (payload.containsKey("category")) fields.put("category", optStr(payload.get("category"), 50, "category"));
        if (payload.containsKey("analysis")) {
            Object analysis = payload.get("analysis");
            fields.put("analysis", analysis == null ? null : json.toJson(analysis));
        }

        if (!fields.isEmpty()) {
            // updateByMap writes explicit nulls too (PUT is a full-field replace of provided keys).
            companyMapper.updateByMap(companyId, fields, LocalDateTime.now());
        }
        return payload(companyMapper.selectById(companyId));
    }

    @DeleteMapping("/{companyId}")
    public ResponseEntity<Void> delete(@PathVariable int companyId) {
        getOr404(companyId);
        contactMapper.clearCompany(companyId);
        companyMapper.deleteById(companyId);
        return ResponseEntity.noContent().build();
    }

    // ------------------------------------------------------------------
    // Analysis
    // ------------------------------------------------------------------

    @PostMapping("/batch-analyze")
    public Map<String, Object> batchAnalyze(@RequestBody(required = false) Map<String, Object> payload) {
        List<Integer> ids = new ArrayList<>();
        if (payload != null && payload.get("company_ids") instanceof List<?> list && !list.isEmpty()) {
            for (Object item : list) {
                if (item instanceof Number n) ids.add(n.intValue());
                else if (item instanceof String s && s.trim().matches("\\d+")) ids.add(Integer.parseInt(s.trim()));
                else throw ApiException.badRequest("company_ids 必须是整数列表");
            }
        }
        List<Company> companies;
        if (!ids.isEmpty()) {
            companies = companyMapper.selectByIds(ids);
            if (companies.size() > 200) companies = new ArrayList<>(companies.subList(0, 200));
        } else {
            companies = companyMapper.selectWithoutAnalysis(200);
        }
        int analyzed = 0;
        int failed = 0;
        for (Company company : companies) {
            try {
                Map<String, Object> analysis = analyzerService.analyzeCompany(company);
                String analysisJson = json.toJson(analysis);
                Object category = analysis.get("category");
                String newCategory = null;
                if ((company.getCategory() == null || company.getCategory().isEmpty())
                        && category != null && !String.valueOf(category).isEmpty()) {
                    newCategory = String.valueOf(category);
                }
                companyMapper.updateAnalysis(company.getId(), analysisJson, newCategory);
                if (newCategory != null) company.setCategory(newCategory);
                analyzed++;
            } catch (Exception e) {
                failed++;
            }
        }
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("analyzed", analyzed);
        out.put("failed", failed);
        out.put("total", companies.size());
        return out;
    }

    @PostMapping("/{companyId}/analyze")
    public Map<String, Object> analyze(@PathVariable int companyId) {
        Company company = getOr404(companyId);
        Map<String, Object> analysis = analyzerService.analyzeCompany(company);
        String analysisJson = json.toJson(analysis);
        Object category = analysis.get("category");
        String newCategory = null;
        if ((company.getCategory() == null || company.getCategory().isEmpty())
                && category != null && !String.valueOf(category).isEmpty()) {
            newCategory = String.valueOf(category);
        }
        companyMapper.updateAnalysis(company.getId(), analysisJson, newCategory);
        Company fresh = companyMapper.selectById(company.getId());
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("company", payload(fresh));
        out.put("analysis", analysis);
        return out;
    }

    // ------------------------------------------------------------------

    private static String validateEmail(Object raw) {
        if (raw == null) return null;
        String text = Helpers.normalizeEmail(String.valueOf(raw));
        if (text.isEmpty()) return null;
        if (text.length() > 200) throw ApiException.unprocessable("email: 长度不能超过 200");
        if (!Helpers.isValidEmail(text)) throw ApiException.badRequest("邮箱格式不正确");
        return text;
    }

    private static Integer parsePriority(Object raw) {
        if (raw == null) return null;
        if (raw instanceof Number n) return n.intValue();
        if (raw instanceof String s) {
            String t = s.trim();
            if (t.isEmpty()) return null;
            try { return Integer.parseInt(t); } catch (NumberFormatException e) {
                throw ApiException.unprocessable("priority: 必须是整数");
            }
        }
        throw ApiException.unprocessable("priority: 必须是整数");
    }

    private static String optStr(Object raw, Integer maxLen, String field) {
        if (raw == null) return null;
        String s = String.valueOf(raw);
        if (maxLen != null && s.length() > maxLen) {
            throw ApiException.unprocessable(field + ": 长度不能超过 " + maxLen);
        }
        return s;
    }

    private static long toLong(Object v) {
        if (v == null) return 0;
        if (v instanceof Number n) return n.longValue();
        try { return Long.parseLong(String.valueOf(v).trim()); } catch (Exception e) { return 0; }
    }
}
