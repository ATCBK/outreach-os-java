package com.outreach.web;

import com.outreach.common.ApiException;
import com.outreach.common.Helpers;
import com.outreach.entity.Contact;
import com.outreach.mapper.ContactMapper;
import com.outreach.service.ContactsService;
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
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/contacts")
@RequiredArgsConstructor
public class ContactsController {
    private final ContactMapper contactMapper;
    private final ContactsService service;

    @PostMapping("")
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Object> create(@RequestBody(required = false) Map<String, Object> payload) {
        if (payload == null) throw ApiException.unprocessable("请求参数校验失败");
        Contact c = new Contact();
        String name = validateName(payload.get("name"));
        c.setName(name);
        String email = validateEmail(payload.get("email"), true);
        c.setEmail(email);
        c.setTitle(optStr(payload.get("title"), 200, "title"));
        c.setPhone(optStr(payload.get("phone"), 50, "phone"));
        c.setCompany(optStr(payload.get("company"), 200, "company"));
        c.setCompanyWebsite(optStr(payload.get("company_website"), 500, "company_website"));
        c.setLinkedinUrl(optStr(payload.get("linkedin_url"), 500, "linkedin_url"));
        c.setTags(optStr(payload.get("tags"), 500, "tags"));
        c.setNotes(optStr(payload.get("notes"), null, "notes"));
        Object cat = payload.get("category");
        c.setCategory(cat == null ? "general" : normalizeCategory(String.valueOf(cat)));
        Contact created = service.create(c);
        return service.contactResponse(created);
    }

    @GetMapping("")
    public Map<String, Object> list(
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(name = "page_size", defaultValue = "20") int pageSize,
            @RequestParam(required = false) String category,
            @RequestParam(required = false) String company,
            @RequestParam(required = false) String search,
            @RequestParam(name = "include_demo", defaultValue = "true") boolean includeDemo) {
        if (page < 1) throw ApiException.unprocessable("请求参数格式不正确");
        if (pageSize < 1 || pageSize > 100) throw ApiException.unprocessable("请求参数格式不正确");
        String cat = null;
        if (category != null && !category.isBlank()) {
            cat = normalizeCategory(category);
        }
        long total = contactMapper.countFiltered(cat, company, search, includeDemo);
        int offset = (page - 1) * pageSize;
        List<Contact> rows = contactMapper.listFiltered(cat, company, search, includeDemo, offset, pageSize);
        List<Map<String, Object>> items = new ArrayList<>();
        for (Contact c : rows) items.add(service.listItem(c));
        return Helpers.pagination(items, total, page, pageSize);
    }

    @GetMapping("/duplicates")
    public Map<String, Object> duplicates() {
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("by_email", service.duplicateGroups());
        out.put("similar", service.similarNameGroups(200));
        return out;
    }

    @PostMapping("/merge")
    public Map<String, Object> merge(@RequestBody(required = false) Map<String, Object> payload) {
        if (payload == null) throw ApiException.badRequest("keep_id 必须是整数");
        Object keepRaw = payload.get("keep_id");
        if (!(keepRaw instanceof Number n) || (keepRaw instanceof Double) || (keepRaw instanceof Float)) {
            throw ApiException.badRequest("keep_id 必须是整数");
        }
        int keepId = n.intValue();
        List<Integer> mergeIds = new ArrayList<>();
        Object mergeRaw = payload.get("merge_ids");
        if (mergeRaw instanceof List<?> list) {
            for (Object item : list) {
                if (item instanceof Number num) mergeIds.add(num.intValue());
                else if (item instanceof String s && s.trim().matches("-?\\d+")) mergeIds.add(Integer.parseInt(s.trim()));
                else throw ApiException.badRequest("merge_ids 必须是整数列表");
            }
        } else if (mergeRaw != null) {
            throw ApiException.badRequest("merge_ids 必须是整数列表");
        }
        return service.merge(keepId, mergeIds);
    }

    @PostMapping("/import")
    public Map<String, Object> importFile(@RequestParam(name = "file", required = false) MultipartFile file) {
        if (file == null) throw ApiException.unprocessable("请求参数校验失败");
        byte[] content;
        try {
            content = file.getBytes();
        } catch (IOException e) {
            throw ApiException.badRequest("无法读取上传文件");
        }
        if (content.length == 0) throw ApiException.badRequest("文件为空");
        if (content.length > 5 * 1024 * 1024) throw ApiException.badRequest("文件不能超过 5MB");
        List<Map<String, Object>> rows;
        try {
            rows = service.parseImport(file.getOriginalFilename() == null ? "" : file.getOriginalFilename(), content);
        } catch (Exception e) {
            throw ApiException.badRequest("无法解析文件：" + (e.getMessage() == null ? e.getClass().getSimpleName() : e.getMessage()));
        }
        if (rows.isEmpty()) throw ApiException.badRequest("文件中没有联系人数据");
        return service.importContacts(rows);
    }

    @GetMapping("/stats/summary")
    public Map<String, Object> stats() {
        return service.stats();
    }

    @GetMapping("/{contactId}")
    public Map<String, Object> get(@PathVariable int contactId) {
        Contact contact = contactMapper.selectById(contactId);
        if (contact == null) throw ApiException.notFound("Contact not found");
        return service.contactResponse(contact);
    }

    @PutMapping("/{contactId}")
    public Map<String, Object> update(@PathVariable int contactId, @RequestBody(required = false) Map<String, Object> payload) {
        if (payload == null) throw ApiException.unprocessable("请求参数校验失败");
        Map<String, Object> fields = new LinkedHashMap<>();
        if (payload.containsKey("name") && payload.get("name") != null) {
            fields.put("name", validateName(payload.get("name")));
        }
        if (payload.containsKey("email") && payload.get("email") != null) {
            fields.put("email", validateEmail(payload.get("email"), false));
        }
        if (payload.containsKey("category") && payload.get("category") != null) {
            fields.put("category", normalizeCategory(String.valueOf(payload.get("category"))));
        }
        putOptStr(fields, payload, "title", 200);
        putOptStr(fields, payload, "phone", 50);
        putOptStr(fields, payload, "company", 200);
        putOptStr(fields, payload, "company_website", 500);
        putOptStr(fields, payload, "linkedin_url", 500);
        putOptStr(fields, payload, "tags", 500);
        if (payload.containsKey("notes") && payload.get("notes") != null) {
            fields.put("notes", String.valueOf(payload.get("notes")));
        }
        Contact updated = service.update(contactId, fields);
        return service.contactResponse(updated);
    }

    @DeleteMapping("/{contactId}")
    public ResponseEntity<Void> delete(@PathVariable int contactId) {
        service.delete(contactId);
        return ResponseEntity.noContent().build();
    }

    // ------------------------------------------------------------------

    private static String validateName(Object raw) {
        if (raw == null) throw ApiException.unprocessable("name: 不能为空");
        String name = String.valueOf(raw);
        if (name.length() < 1) throw ApiException.unprocessable("name: 不能为空");
        if (name.length() > 100) throw ApiException.unprocessable("name: 长度不能超过 100");
        return name;
    }

    private static String validateEmail(Object raw, boolean required) {
        if (raw == null) {
            if (required) throw ApiException.unprocessable("email: 不能为空");
            return null;
        }
        String email = String.valueOf(raw).trim();
        if (!Helpers.isValidEmail(email)) throw ApiException.unprocessable("邮箱格式不正确");
        return email;
    }

    private static String normalizeCategory(String value) {
        String cat = value.trim().toLowerCase();
        if (!List.of("recruiter", "hiring_manager", "referral", "general").contains(cat)) {
            throw ApiException.unprocessable("category: 分类值不正确");
        }
        return cat;
    }

    private static String optStr(Object raw, Integer maxLen, String field) {
        if (raw == null) return null;
        String s = String.valueOf(raw);
        if (maxLen != null && s.length() > maxLen) {
            throw ApiException.unprocessable(field + ": 长度不能超过 " + maxLen);
        }
        return s;
    }

    private static void putOptStr(Map<String, Object> fields, Map<String, Object> payload, String key, int maxLen) {
        if (!payload.containsKey(key) || payload.get(key) == null) return;
        fields.put(key, optStr(payload.get(key), maxLen, key));
    }
}
