package com.outreach.web;

import com.outreach.common.ApiException;
import com.outreach.common.Helpers;
import com.outreach.common.JsonUtil;
import com.outreach.common.PyTime;
import com.outreach.config.OutreachProperties;
import com.outreach.entity.Resume;
import com.outreach.mapper.CampaignMapper;
import com.outreach.mapper.EmailRecordMapper;
import com.outreach.mapper.ResumeMapper;
import com.outreach.service.ResumeParserService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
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

import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/** Port of api/resumes.py. */
@RestController
@RequestMapping("/api/resumes")
@RequiredArgsConstructor
public class ResumesController {
    private static final DateTimeFormatter TS = DateTimeFormatter.ofPattern("yyyyMMdd_HHmmss");

    private final ResumeMapper resumeMapper;
    private final EmailRecordMapper emailRecordMapper;
    private final CampaignMapper campaignMapper;
    private final ResumeParserService parserService;
    private final OutreachProperties props;
    private final JsonUtil json;

    private static String str(Object v) { return v == null ? "" : String.valueOf(v); }

    /** ResumeResponse: JSON fields deserialize to real JSON values, not strings. */
    private Map<String, Object> fullPayload(Resume r) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", r.getId());
        m.put("filename", r.getFilename());
        m.put("file_path", r.getFilePath());
        m.put("file_size", r.getFileSize());
        m.put("parsed_data", r.getParsedData() == null ? null : json.parse(r.getParsedData()));
        m.put("full_name", r.getFullName());
        m.put("email", r.getEmail());
        m.put("phone", r.getPhone());
        m.put("summary", r.getSummary());
        m.put("skills", r.getSkills() == null ? null : json.parse(r.getSkills()));
        m.put("experience", r.getExperience() == null ? null : json.parse(r.getExperience()));
        m.put("education", r.getEducation() == null ? null : json.parse(r.getEducation()));
        m.put("created_at", PyTime.format(r.getCreatedAt()));
        m.put("updated_at", PyTime.format(r.getUpdatedAt()));
        return m;
    }

    private Map<String, Object> listPayload(Resume r) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", r.getId());
        m.put("filename", r.getFilename());
        m.put("full_name", r.getFullName());
        m.put("email", r.getEmail());
        m.put("created_at", PyTime.format(r.getCreatedAt()));
        return m;
    }

    private Resume require(int id) {
        Resume r = resumeMapper.selectById(id);
        if (r == null) throw ApiException.notFound("Resume not found");
        return r;
    }

    @PostMapping("")
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Object> upload(@RequestParam(value = "file", required = false) MultipartFile file,
                                      @RequestParam(value = "use_ai_parsing", required = false) Boolean useAiParsing) {
        if (file == null) throw ApiException.unprocessable("file: field required");
        String originalFilename = file.getOriginalFilename() == null ? "" : file.getOriginalFilename();

        // Validate file type by extension and magic bytes.
        if (!Helpers.isValidPdf(originalFilename)) {
            throw ApiException.badRequest("Only PDF files are allowed");
        }

        byte[] header = new byte[5];
        int read = 0;
        try (InputStream in = file.getInputStream()) {
            read = in.readNBytes(header, 0, 5);
        } catch (IOException e) {
            throw ApiException.badRequest("Only PDF files are allowed");
        }
        if (read != 5 || !"%PDF-".equals(new String(header, java.nio.charset.StandardCharsets.ISO_8859_1))) {
            throw ApiException.badRequest("Only PDF files are allowed");
        }

        // Validate file size
        long fileSize = file.getSize();
        long maxSize = props.getMaxUploadSize();
        if (fileSize > maxSize) {
            throw ApiException.badRequest("File size exceeds maximum allowed size of " + maxSize + " bytes");
        }

        // Create upload directory if not exists
        Path uploadDir = Paths.get(props.getUploadDir());
        try {
            Files.createDirectories(uploadDir);
        } catch (IOException e) {
            throw new ApiException(500, "Failed to save uploaded file");
        }

        // Unique filename (uuid avoids same-second collisions).
        String timestamp = LocalDateTime.now().format(TS);
        String safeFilename = Helpers.sanitizeFilename(originalFilename);
        String uniqueFilename = timestamp + "_" + UUID.randomUUID().toString().replace("-", "") + "_" + safeFilename;
        Path target = uploadDir.resolve(uniqueFilename);
        String filePath = target.toString();

        try (InputStream in = file.getInputStream()) {
            Files.copy(in, target, StandardCopyOption.REPLACE_EXISTING);
        } catch (Exception e) {
            deleteQuietly(filePath);
            throw new ApiException(500, "Failed to save uploaded file");
        }

        Map<String, Object> parsedData;
        try {
            parsedData = parserService.parsePdf(filePath);
        } catch (Exception e) {
            deleteQuietly(filePath);
            throw ApiException.badRequest("Unable to parse the uploaded PDF");
        }

        // Use AI parsing if requested
        if (Boolean.TRUE.equals(useAiParsing) && parsedData.get("raw_text") != null
                && !str(parsedData.get("raw_text")).isEmpty()) {
            try {
                Map<String, Object> aiParsed = parserService.parseWithAi(str(parsedData.get("raw_text")));
                if (!Boolean.TRUE.equals(aiParsed.get("fallback"))) {
                    parsedData.putAll(aiParsed);
                }
            } catch (Exception e) {
                // Continue with basic parsing if AI fails
            }
        }

        Resume resume = new Resume();
        try {
            LocalDateTime now = LocalDateTime.now();
            resume.setFilename(originalFilename);
            resume.setFilePath(filePath);
            resume.setFileSize((int) fileSize);
            resume.setParsedData(json.toJson(parsedData));
            resume.setFullName(nullIfNull(parsedData.get("full_name")));
            resume.setEmail(nullIfNull(parsedData.get("email")));
            resume.setPhone(nullIfNull(parsedData.get("phone")));
            resume.setSummary(nullIfNull(parsedData.get("summary")));
            resume.setSkills(parsedData.get("skills") == null ? null : json.toJson(parsedData.get("skills")));
            resume.setExperience(parsedData.get("experience") == null ? null : json.toJson(parsedData.get("experience")));
            resume.setEducation(parsedData.get("education") == null ? null : json.toJson(parsedData.get("education")));
            resume.setIsDemo(0);
            resume.setCreatedAt(now);
            resume.setUpdatedAt(now);
            resumeMapper.insert(resume);
        } catch (Exception e) {
            deleteQuietly(filePath);
            throw new ApiException(500, "Failed to save resume");
        }
        Resume saved = resumeMapper.selectById(resume.getId());
        return fullPayload(saved == null ? resume : saved);
    }

    private static String nullIfNull(Object v) {
        if (v == null) return null;
        String s = String.valueOf(v);
        return s;
    }

    private static void deleteQuietly(String filePath) {
        if (filePath == null || filePath.isEmpty()) return;
        try {
            File f = new File(filePath);
            if (f.exists()) f.delete();
        } catch (Exception ignored) {
        }
    }

    @GetMapping("")
    public List<Map<String, Object>> list(@RequestParam(value = "skip", required = false, defaultValue = "0") int skip,
                                          @RequestParam(value = "limit", required = false, defaultValue = "20") int limit,
                                          @RequestParam(value = "include_demo", required = false, defaultValue = "true") boolean includeDemo) {
        if (skip < 0) throw ApiException.unprocessable("skip: ensure this value is greater than or equal to 0");
        if (limit < 1 || limit > 100) {
            throw ApiException.unprocessable("limit: ensure this value is between 1 and 100");
        }
        List<Resume> filtered = new ArrayList<>();
        for (Resume r : resumeMapper.listAll()) {
            boolean isDemo = r.getIsDemo() != null && r.getIsDemo() != 0;
            if (!includeDemo && isDemo) continue;
            filtered.add(r);
        }
        List<Map<String, Object>> out = new ArrayList<>();
        int end = Math.min(filtered.size(), skip + limit);
        for (int i = Math.max(0, skip); i < end; i++) {
            out.add(listPayload(filtered.get(i)));
        }
        return out;
    }

    @GetMapping("/{resumeId}")
    public Map<String, Object> get(@PathVariable int resumeId) {
        return fullPayload(require(resumeId));
    }

    @PutMapping("/{resumeId}")
    public Map<String, Object> update(@PathVariable int resumeId, @RequestBody(required = false) Map<String, Object> payload) {
        Resume resume = require(resumeId);
        if (payload == null) payload = new LinkedHashMap<>();
        // Ignore explicit nulls so a partial update cannot wipe row data.
        if (payload.get("full_name") != null) resume.setFullName(String.valueOf(payload.get("full_name")));
        if (payload.get("email") != null) resume.setEmail(String.valueOf(payload.get("email")));
        if (payload.get("phone") != null) resume.setPhone(String.valueOf(payload.get("phone")));
        if (payload.get("summary") != null) resume.setSummary(String.valueOf(payload.get("summary")));
        if (payload.get("skills") != null) resume.setSkills(jsonField(payload.get("skills")));
        if (payload.get("experience") != null) resume.setExperience(jsonField(payload.get("experience")));
        if (payload.get("education") != null) resume.setEducation(jsonField(payload.get("education")));
        resume.setUpdatedAt(LocalDateTime.now());
        resumeMapper.updateById(resume);
        return fullPayload(require(resumeId));
    }

    private String jsonField(Object value) {
        // Match Python JSON column semantics: the client value is serialized as JSON.
        return json.toJson(value);
    }

    @DeleteMapping("/{resumeId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable int resumeId) {
        Resume resume = require(resumeId);

        // Delete file from filesystem
        deleteQuietly(resume.getFilePath());

        // Keep historical emails but unlink the resume reference.
        emailRecordMapper.clearResume(resumeId);
        campaignMapper.clearResume(resumeId);
        resumeMapper.deleteById(resumeId);
    }

    @PostMapping("/{resumeId}/reparse")
    public Map<String, Object> reparse(@PathVariable int resumeId,
                                       @RequestParam(value = "use_ai", required = false, defaultValue = "true") boolean useAi) {
        Resume resume = require(resumeId);

        if (resume.getFilePath() == null || resume.getFilePath().isEmpty()
                || !new File(resume.getFilePath()).exists()) {
            throw ApiException.notFound("Resume file not found on disk");
        }

        try {
            Map<String, Object> parsedData = parserService.parsePdf(resume.getFilePath());

            if (useAi && parsedData.get("raw_text") != null && !str(parsedData.get("raw_text")).isEmpty()) {
                Map<String, Object> aiParsed = parserService.parseWithAi(str(parsedData.get("raw_text")));
                if (!Boolean.TRUE.equals(aiParsed.get("fallback"))) {
                    parsedData.putAll(aiParsed);
                }
            }

            resume.setParsedData(json.toJson(parsedData));
            resume.setFullName(nullIfNull(parsedData.get("full_name")));
            resume.setEmail(nullIfNull(parsedData.get("email")));
            resume.setPhone(nullIfNull(parsedData.get("phone")));
            resume.setSummary(nullIfNull(parsedData.get("summary")));
            resume.setSkills(parsedData.get("skills") == null ? null : json.toJson(parsedData.get("skills")));
            resume.setExperience(parsedData.get("experience") == null ? null : json.toJson(parsedData.get("experience")));
            resume.setEducation(parsedData.get("education") == null ? null : json.toJson(parsedData.get("education")));
            resume.setUpdatedAt(LocalDateTime.now());
            resumeMapper.updateById(resume);
            return fullPayload(require(resumeId));
        } catch (ApiException e) {
            throw e;
        } catch (Exception e) {
            throw new ApiException(500, "Failed to reparse resume: " + (e.getMessage() == null ? "" : e.getMessage()));
        }
    }
}
