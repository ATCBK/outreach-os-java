package com.outreach.web;

import com.outreach.common.ApiException;
import com.outreach.common.Helpers;
import com.outreach.common.JsonUtil;
import com.outreach.common.PyTime;
import com.outreach.entity.Campaign;
import com.outreach.entity.Contact;
import com.outreach.entity.EmailRecord;
import com.outreach.entity.EmailTemplate;
import com.outreach.entity.Resume;
import com.outreach.mapper.CampaignMapper;
import com.outreach.mapper.CompanyMapper;
import com.outreach.mapper.ContactMapper;
import com.outreach.mapper.EmailRecordMapper;
import com.outreach.mapper.EmailTemplateMapper;
import com.outreach.mapper.ResumeMapper;
import com.outreach.service.AppSettingsService;
import com.outreach.service.AutomationRulesService;
import com.outreach.service.CampaignService;
import com.outreach.service.CampaignSenderService;
import com.outreach.service.EmailGeneratorService;
import com.outreach.service.RecordSerializerService;
import com.outreach.service.SignificanceService;
import com.outreach.service.TemplateService;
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

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;

@RestController
@RequestMapping("/api/campaigns")
@RequiredArgsConstructor
public class CampaignsController {
    private static final String NOT_CONFIGURED_DETAIL = "未配置发信邮箱，请先在设置中配置 SMTP";
    private static final Pattern HHMM = Pattern.compile("^([01]\\d|2[0-3]):[0-5]\\d$");
    private static final List<String> SCHEDULE_FIELDS = List.of(
            "send_window_start", "send_window_end", "weekdays_only", "scheduled_start_at");
    private static final Set<String> AB_MODES = Set.of("random", "round_robin", "weighted", "explore");

    private final CampaignMapper campaignMapper;
    private final EmailRecordMapper recordMapper;
    private final EmailTemplateMapper templateMapper;
    private final CompanyMapper companyMapper;
    private final ContactMapper contactMapper;
    private final ResumeMapper resumeMapper;
    private final CampaignService campaignService;
    private final CampaignSenderService sender;
    private final AppSettingsService appSettings;
    private final AutomationRulesService rulesService;
    private final SignificanceService significanceService;
    private final RecordSerializerService serializer;
    private final JsonUtil json;

    private Campaign require(int id) {
        Campaign c = campaignMapper.selectById(id);
        if (c == null) throw ApiException.notFound("Campaign not found");
        return c;
    }

    private List<Integer> validateCompanyIds(List<Integer> ids) {
        List<Integer> unique = unique(ids);
        if (unique.isEmpty()) throw ApiException.badRequest("请选择至少一个公司");
        List<Integer> found = new ArrayList<>();
        if (!unique.isEmpty()) {
            for (var c : companyMapper.selectByIds(unique)) found.add(c.getId());
        }
        List<Integer> missing = new ArrayList<>();
        for (Integer id : unique) if (!found.contains(id)) missing.add(id);
        if (!missing.isEmpty()) {
            StringBuilder sb = new StringBuilder();
            for (int i = 0; i < missing.size(); i++) { if (i > 0) sb.append(", "); sb.append(missing.get(i)); }
            throw ApiException.badRequest("公司不存在：" + sb);
        }
        return unique;
    }

    private List<Integer> validateTemplateIds(List<Integer> ids) {
        List<Integer> unique = unique(ids);
        if (unique.isEmpty()) throw ApiException.badRequest("请选择至少一个模板");
        List<EmailTemplate> rows = new ArrayList<>();
        List<Integer> missing = new ArrayList<>();
        Map<Integer, EmailTemplate> byId = new LinkedHashMap<>();
        for (EmailTemplate t : templateMapper.listAll()) byId.put(t.getId(), t);
        for (Integer id : unique) {
            EmailTemplate t = byId.get(id);
            if (t == null) missing.add(id); else rows.add(t);
        }
        if (!missing.isEmpty()) {
            StringBuilder sb = new StringBuilder();
            for (int i = 0; i < missing.size(); i++) { if (i > 0) sb.append(", "); sb.append(missing.get(i)); }
            throw ApiException.badRequest("模板不存在：" + sb);
        }
        List<String> inactive = new ArrayList<>();
        for (EmailTemplate t : rows) if (t.getIsActive() == null || t.getIsActive() == 0) inactive.add(t.getName());
        if (!inactive.isEmpty()) throw ApiException.badRequest("模板已停用：" + String.join("、", inactive));
        List<String> notReady = new ArrayList<>();
        for (EmailTemplate t : rows) {
            if (!EmailGeneratorService.isBulkReady(t.getSubjectTemplate(), t.getBodyTemplate()) || TemplateService.isFollowUpTemplate(t)) {
                notReady.add(t.getName());
            }
        }
        if (!notReady.isEmpty()) {
            throw ApiException.badRequest("模板包含需人工填写的个性化变量，不能用于批量发送：" + String.join("、", notReady));
        }
        return unique;
    }

    private void validateResumeId(Integer resumeId) {
        if (resumeId == null) return;
        if (resumeMapper.selectById(resumeId) == null) throw ApiException.badRequest("简历不存在");
    }

    private static List<Integer> unique(List<Integer> values) {
        if (values == null) return new ArrayList<>();
        List<Integer> out = new ArrayList<>();
        for (Integer v : values) if (v != null && !out.contains(v)) out.add(v);
        return out;
    }

    private static List<Integer> intList(Object value) {
        List<Integer> out = new ArrayList<>();
        if (value instanceof List<?> raw) {
            for (Object o : raw) {
                if (o instanceof Number n) out.add(n.intValue());
                else if (o instanceof String s) { try { out.add(Integer.parseInt(s.trim())); } catch (Exception ignored) { } }
                else throw ApiException.unprocessable("ids must be integers");
            }
        } else if (value != null) {
            throw ApiException.unprocessable("ids must be a list");
        }
        return out;
    }

    /** Validate and stage send-window / schedule changes from a payload. */
    private Map<String, Object> applySchedule(Campaign campaign, Map<String, Object> payload) {
        Map<String, Object> applied = new LinkedHashMap<>();
        for (String field : List.of("send_window_start", "send_window_end")) {
            if (!payload.containsKey(field)) continue;
            Object raw = payload.get(field);
            String value = raw == null ? null : String.valueOf(raw).trim();
            if (value != null && !value.isEmpty() && !HHMM.matcher(value).matches()) {
                throw ApiException.badRequest("发送时段格式应为 HH:MM");
            }
            if (value != null && value.isEmpty()) value = null;
            applied.put(field, value);
        }
        String start = applied.containsKey("send_window_start") ? (String) applied.get("send_window_start") : campaign.getSendWindowStart();
        String end = applied.containsKey("send_window_end") ? (String) applied.get("send_window_end") : campaign.getSendWindowEnd();
        if (start != null && !start.isEmpty() && end != null && !end.isEmpty() && start.compareTo(end) >= 0) {
            throw ApiException.badRequest("发送时段开始时间必须早于结束时间");
        }
        if (payload.containsKey("weekdays_only") && payload.get("weekdays_only") != null) {
            applied.put("weekdays_only", Boolean.parseBoolean(String.valueOf(payload.get("weekdays_only"))) ? 1 : 0);
        }
        if (payload.containsKey("scheduled_start_at")) {
            applied.put("scheduled_start_at", parseTime(payload.get("scheduled_start_at")));
        }
        return applied;
    }

    private static LocalDateTime parseTime(Object v) {
        if (v == null) return null;
        try { return LocalDateTime.parse(String.valueOf(v).trim(), PyTime.PARSER); }
        catch (Exception e) { throw ApiException.unprocessable("scheduled_start_at: invalid datetime"); }
    }

    private Map<String, Object> applyApplied(Campaign c, Map<String, Object> applied) {
        Map<String, Object> fields = new LinkedHashMap<>();
        for (Map.Entry<String, Object> e : applied.entrySet()) fields.put(e.getKey(), e.getValue());
        return fields;
    }

    @GetMapping("")
    public List<Map<String, Object>> list() {
        List<Map<String, Object>> out = new ArrayList<>();
        for (Campaign c : campaignMapper.listByCreatedDesc()) {
            out.add(campaignService.serialize(c, campaignService.buildCounts(c.getId()), null));
        }
        return out;
    }

    @PostMapping("")
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Object> create(@RequestBody Map<String, Object> payload) {
        String name = payload.get("name") == null ? "" : String.valueOf(payload.get("name")).trim();
        if (name.isEmpty()) throw ApiException.badRequest("活动名称不能为空");
        if (name.length() > 200) throw ApiException.unprocessable("name too long");
        List<Integer> companyIds = validateCompanyIds(intList(payload.get("company_ids")));
        List<Integer> templateIds = validateTemplateIds(intList(payload.get("template_ids")));
        String abMode = payload.get("ab_mode") == null ? "random" : String.valueOf(payload.get("ab_mode"));
        if (!AB_MODES.contains(abMode)) throw ApiException.unprocessable("ab_mode invalid");
        int dailyLimit = payload.get("daily_limit") instanceof Number n ? n.intValue() : 20;
        int interval = payload.get("interval_seconds") instanceof Number n ? n.intValue() : 45;
        if (dailyLimit < 1 || dailyLimit > 1000) throw ApiException.unprocessable("daily_limit out of range");
        if (interval < 0 || interval > 86400) throw ApiException.unprocessable("interval_seconds out of range");
        boolean dryRun = payload.get("dry_run") == null || Boolean.parseBoolean(String.valueOf(payload.get("dry_run")));
        Integer resumeId = payload.get("resume_id") instanceof Number n ? n.intValue() : null;
        validateResumeId(resumeId);

        LocalDateTime now = LocalDateTime.now();
        Campaign c = new Campaign();
        c.setName(name);
        c.setStatus("draft");
        c.setTemplateIds(json.toJson(templateIds));
        c.setCompanyIds(json.toJson(companyIds));
        c.setAbMode(abMode);
        c.setDailyLimit(dailyLimit);
        c.setIntervalSeconds(interval);
        c.setDryRun(dryRun ? 1 : 0);
        c.setResumeId(resumeId);
        c.setWeekdaysOnly(payload.get("weekdays_only") == null || Boolean.parseBoolean(String.valueOf(payload.get("weekdays_only"))) ? 1 : 0);
        c.setCreatedAt(now);
        Map<String, Object> applied = applySchedule(c, payload);
        c.setSendWindowStart((String) applied.get("send_window_start"));
        c.setSendWindowEnd((String) applied.get("send_window_end"));
        if (applied.get("weekdays_only") != null) c.setWeekdaysOnly(((Number) applied.get("weekdays_only")).intValue());
        c.setScheduledStartAt((LocalDateTime) applied.get("scheduled_start_at"));
        campaignMapper.insert(c);
        return campaignService.detail(campaignMapper.selectById(c.getId()));
    }

    @GetMapping("/{campaignId}")
    public Map<String, Object> get(@PathVariable int campaignId) {
        return campaignService.detail(require(campaignId));
    }

    @PutMapping("/{campaignId}")
    public Map<String, Object> update(@PathVariable int campaignId, @RequestBody Map<String, Object> payload) {
        Campaign campaign = require(campaignId);
        Set<String> keys = payload.keySet();
        String status = campaign.statusValue();
        if (!status.equals("draft")) {
            boolean dryRunOnly = keys.stream().allMatch("dry_run"::equals);
            if (!(status.equals("prepared") && dryRunOnly)) {
                throw ApiException.badRequest("仅草稿状态可编辑；已准备活动只能切换 dry-run");
            }
        }
        Map<String, Object> fields = new LinkedHashMap<>();
        if (payload.containsKey("name") && payload.get("name") != null) {
            String name = String.valueOf(payload.get("name")).trim();
            if (name.isEmpty()) throw ApiException.badRequest("活动名称不能为空");
            fields.put("name", name);
        }
        if (payload.containsKey("company_ids") && payload.get("company_ids") != null) {
            fields.put("company_ids", json.toJson(validateCompanyIds(intList(payload.get("company_ids")))));
        }
        if (payload.containsKey("template_ids") && payload.get("template_ids") != null) {
            fields.put("template_ids", json.toJson(validateTemplateIds(intList(payload.get("template_ids")))));
        }
        if (payload.containsKey("resume_id")) {
            Integer resumeId = payload.get("resume_id") instanceof Number n ? n.intValue() : null;
            validateResumeId(resumeId);
            fields.put("resume_id", resumeId);
        }
        if (payload.containsKey("ab_mode") && payload.get("ab_mode") != null) {
            String abMode = String.valueOf(payload.get("ab_mode"));
            if (!AB_MODES.contains(abMode)) throw ApiException.unprocessable("ab_mode invalid");
            fields.put("ab_mode", abMode);
        }
        if (payload.containsKey("daily_limit") && payload.get("daily_limit") != null) {
            fields.put("daily_limit", ((Number) payload.get("daily_limit")).intValue());
        }
        if (payload.containsKey("interval_seconds") && payload.get("interval_seconds") != null) {
            fields.put("interval_seconds", ((Number) payload.get("interval_seconds")).intValue());
        }
        boolean hasSchedule = SCHEDULE_FIELDS.stream().anyMatch(payload::containsKey);
        if (hasSchedule) {
            if (!status.equals("draft") && !status.equals("prepared")) {
                throw ApiException.badRequest("仅草稿或已准备状态可调整发送计划");
            }
            Map<String, Object> applied = applySchedule(campaign, payload);
            fields.putAll(applied);
        }
        if (payload.containsKey("dry_run") && payload.get("dry_run") != null) {
            boolean newDryRun = Boolean.parseBoolean(String.valueOf(payload.get("dry_run")));
            fields.put("dry_run", newDryRun ? 1 : 0);
            if (status.equals("prepared")) {
                String target = newDryRun ? "generated" : "queued";
                String source = newDryRun ? "queued" : "generated";
                recordMapper.updateStatusByCampaign(campaign.getId(), source, target);
            }
        }
        if (!fields.isEmpty()) campaignMapper.updateSelective(campaignId, fields);
        return campaignService.detail(campaignMapper.selectById(campaignId));
    }

    @DeleteMapping("/{campaignId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable int campaignId) {
        require(campaignId);
        recordMapper.clearCampaign(campaignId);
        List<Integer> ids = new ArrayList<>();
        for (EmailRecord r : recordMapper.listCampaignRecords(campaignId)) ids.add(r.getId());
        for (Integer id : ids) recordMapper.deleteById(id);
        campaignMapper.deleteById(campaignId);
    }

    @PostMapping("/{campaignId}/prepare")
    public Map<String, Object> prepare(@PathVariable int campaignId) {
        Campaign campaign = require(campaignId);
        try {
            return campaignService.prepare(campaign);
        } catch (IllegalArgumentException ex) {
            throw ApiException.badRequest(ex.getMessage());
        }
    }

    @PostMapping("/{campaignId}/start")
    public Map<String, Object> start(@PathVariable int campaignId) {
        Campaign campaign = require(campaignId);
        if ("running".equals(campaign.statusValue())) throw ApiException.badRequest("活动正在运行");
        if ("paused".equals(campaign.statusValue())) throw ApiException.badRequest("活动已暂停，请使用继续");
        long recordCount = recordMapper.countByCampaign(campaignId, null);
        if (recordCount == 0) {
            try {
                campaignService.prepare(campaign);
            } catch (IllegalArgumentException ex) {
                throw ApiException.badRequest(ex.getMessage());
            }
            campaign = require(campaignId);
        }
        LocalDateTime now = LocalDateTime.now();
        boolean dryRun = campaign.getDryRun() != null && campaign.getDryRun() != 0;
        if (dryRun) {
            Map<String, Object> fields = new LinkedHashMap<>();
            fields.put("status", "completed");
            fields.put("started_at", campaign.getStartedAt() == null ? now : campaign.getStartedAt());
            fields.put("finished_at", now);
            fields.put("last_error", null);
            campaignMapper.updateSelective(campaignId, fields);
            return campaignService.detail(campaignMapper.selectById(campaignId));
        }
        if (!appSettings.smtpConfigured(appSettings.getEmailConfig())) {
            throw ApiException.badRequest(NOT_CONFIGURED_DETAIL);
        }
        Map<String, Object> fields = new LinkedHashMap<>();
        fields.put("status", "running");
        fields.put("started_at", now);
        fields.put("finished_at", null);
        fields.put("last_error", null);
        campaignMapper.updateSelective(campaignId, fields);
        sender.startWorker();
        return campaignService.detail(campaignMapper.selectById(campaignId));
    }

    @PostMapping("/{campaignId}/pause")
    public Map<String, Object> pause(@PathVariable int campaignId) {
        Campaign campaign = require(campaignId);
        if ("paused".equals(campaign.statusValue())) return campaignService.detail(campaign);
        if (!"running".equals(campaign.statusValue())) throw ApiException.badRequest("仅运行中的活动可暂停");
        Map<String, Object> fields = new LinkedHashMap<>();
        fields.put("status", "paused");
        campaignMapper.updateSelective(campaignId, fields);
        return campaignService.detail(campaignMapper.selectById(campaignId));
    }

    @PostMapping("/{campaignId}/resume")
    public Map<String, Object> resume(@PathVariable int campaignId) {
        Campaign campaign = require(campaignId);
        if (!"paused".equals(campaign.statusValue())) throw ApiException.badRequest("仅已暂停的活动可继续");
        if (campaign.getDryRun() != null && campaign.getDryRun() != 0) {
            throw ApiException.badRequest("dry-run 活动不会真实发送，无需继续");
        }
        if (!appSettings.smtpConfigured(appSettings.getEmailConfig())) {
            throw ApiException.badRequest(NOT_CONFIGURED_DETAIL);
        }
        Map<String, Object> fields = new LinkedHashMap<>();
        fields.put("status", "running");
        fields.put("last_error", null);
        fields.put("finished_at", null);
        if (campaign.getStartedAt() == null) fields.put("started_at", LocalDateTime.now());
        campaignMapper.updateSelective(campaignId, fields);
        sender.startWorker();
        return campaignService.detail(campaignMapper.selectById(campaignId));
    }

    @PostMapping("/{campaignId}/significance")
    public Map<String, Object> significance(@PathVariable int campaignId) {
        Campaign campaign = require(campaignId);
        List<Integer> templateIds = campaignService.templateIds(campaign);
        List<Map<String, Object>> rules = rulesService.snapshot();
        Map<String, Object> rule = rulesService.resolve(rules, "significance", campaignId);
        double alpha = AutomationRulesService.toDouble(rule.get("alpha"), 0.05);
        if (alpha == 0) alpha = 0.05;
        return significanceService.evaluate(campaign, templateIds, alpha);
    }

    @PostMapping("/{campaignId}/retry-failed")
    public Map<String, Object> retryFailed(@PathVariable int campaignId) {
        Campaign campaign = require(campaignId);
        List<EmailRecord> failedRecords = recordMapper.listByCampaignAndStatus(campaignId, "failed");
        if (failedRecords.isEmpty()) return campaignService.detail(campaign);
        boolean dryRun = campaign.getDryRun() != null && campaign.getDryRun() != 0;
        if (!dryRun && !appSettings.smtpConfigured(appSettings.getEmailConfig())) {
            throw ApiException.badRequest(NOT_CONFIGURED_DETAIL);
        }
        Set<Integer> failedIds = new java.util.HashSet<>();
        List<Integer> failedContactIds = new ArrayList<>();
        for (EmailRecord r : failedRecords) { failedIds.add(r.getId()); failedContactIds.add(r.getContactId()); }
        Set<Integer> activeContacts = new java.util.HashSet<>();
        if (!failedContactIds.isEmpty()) {
            for (Integer cid : failedContactIds) {
                for (EmailRecord other : recordMapper.listByContact(cid)) {
                    if (failedIds.contains(other.getId())) continue;
                    if (CampaignService.ACTIVE_STATUSES.contains(other.statusValue())) activeContacts.add(cid);
                }
            }
        }
        int requeued = 0;
        for (EmailRecord record : failedRecords) {
            Map<String, Object> fields = new LinkedHashMap<>();
            if (activeContacts.contains(record.getContactId())) {
                fields.put("send_error", "该联系人已有其他触达记录，已跳过以避免重复发送");
                fields.put("updated_at", LocalDateTime.now());
                recordMapper.updateSelective(record.getId(), fields);
                continue;
            }
            fields.put("status", dryRun ? "generated" : "queued");
            fields.put("send_error", "");
            fields.put("updated_at", LocalDateTime.now());
            recordMapper.updateSelective(record.getId(), fields);
            requeued++;
        }
        String status = campaign.statusValue();
        if (!dryRun && !status.equals("draft") && !status.equals("prepared")) {
            Map<String, Object> fields = new LinkedHashMap<>();
            fields.put("status", "paused");
            fields.put("finished_at", null);
            fields.put("last_error", requeued > 0
                    ? requeued + " 封邮件已重新排队，点击「继续」开始发送"
                    : "没有可重试的邮件：联系人均已有其他触达记录");
            campaignMapper.updateSelective(campaignId, fields);
        }
        return campaignService.detail(campaignMapper.selectById(campaignId));
    }

    @GetMapping("/{campaignId}/records")
    public Map<String, Object> records(@PathVariable int campaignId,
                                       @RequestParam(defaultValue = "1") int page,
                                       @RequestParam(name = "page_size", defaultValue = "20") int page_size,
                                       @RequestParam(required = false) String status) {
        require(campaignId);
        if (page < 1) throw ApiException.unprocessable("page must be >= 1");
        if (page_size < 1 || page_size > 100) throw ApiException.unprocessable("page_size must be 1..100");
        String statusNorm = status == null || status.isBlank() ? null : status.trim().toLowerCase();
        long total = recordMapper.countByCampaign(campaignId, statusNorm);
        List<EmailRecord> rows = recordMapper.listByCampaignPaged(campaignId, statusNorm, (page - 1) * page_size, page_size);
        List<Map<String, Object>> items = serializer.serializeMany(rows, followUpDays());
        return Helpers.pagination(items, total, page, page_size);
    }

    private int followUpDays() {
        try {
            Map<String, Object> rule = rulesService.resolveFor("follow_up", null);
            int d = AutomationRulesService.toInt(rule.get("delay_days"), 0);
            return d > 0 ? d : 5;
        } catch (Exception e) { return 5; }
    }
}
