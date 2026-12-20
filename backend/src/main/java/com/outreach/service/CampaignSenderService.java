package com.outreach.service;

import com.outreach.common.JsonUtil;
import com.outreach.entity.Campaign;
import com.outreach.entity.Contact;
import com.outreach.entity.EmailRecord;
import com.outreach.entity.Profile;
import com.outreach.entity.Resume;
import com.outreach.mapper.CampaignMapper;
import com.outreach.mapper.ContactMapper;
import com.outreach.mapper.EmailRecordMapper;
import com.outreach.mapper.ResumeMapper;
import jakarta.annotation.PreDestroy;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;

/** Port of services/campaign_sender.py: daemon worker that sends queued campaign emails. */
@Service
@RequiredArgsConstructor
public class CampaignSenderService {
    private static final Logger log = LoggerFactory.getLogger(CampaignSenderService.class);
    public static final int POLL_SECONDS = 3;
    public static final long FOLLOW_UP_SCAN_SECONDS = 60;

    private final CampaignMapper campaignMapper;
    private final EmailRecordMapper recordMapper;
    private final ContactMapper contactMapper;
    private final ResumeMapper resumeMapper;
    private final AppSettingsService appSettings;
    private final AutomationRulesService rulesService;
    private final FollowUpService followUpService;
    private final SmtpClientService smtp;
    private final JsonUtil json;
    private final com.outreach.config.OutreachProperties props;

    private final AtomicBoolean started = new AtomicBoolean(false);
    private volatile boolean stopped = false;
    private volatile ScheduledExecutorService executor;
    private volatile long lastFollowUpScan = 0L;

    public void startWorker() {
        if (!props.isEnableWorker()) return;
        if (!started.compareAndSet(false, true)) return;
        stopped = false;
        ScheduledExecutorService scheduler = Executors.newSingleThreadScheduledExecutor(r -> {
            Thread t = new Thread(r, "campaign-sender");
            t.setDaemon(true);
            return t;
        });
        executor = scheduler;
        scheduler.scheduleWithFixedDelay(this::safeTick, 0, POLL_SECONDS, TimeUnit.SECONDS);
    }

    @EventListener(ApplicationReadyEvent.class)
    public void onReady() {
        int recovered = recoverStuckSending();
        if (recovered > 0) log.info("Campaign worker started; reset {} stuck sending record(s) to queued", recovered);
        startWorker();
    }

    @PreDestroy
    public void shutdown() {
        stopped = true;
        ScheduledExecutorService e = executor;
        if (e != null) e.shutdownNow();
    }

    private void safeTick() {
        if (stopped) return;
        try {
            tick();
        } catch (Exception ex) {
            log.warn("worker tick failed: {}", ex.getMessage());
        }
        long now = System.currentTimeMillis() / 1000;
        if (now - lastFollowUpScan >= FOLLOW_UP_SCAN_SECONDS) {
            lastFollowUpScan = now;
            try {
                followUpScan();
            } catch (Exception ex) {
                log.warn("follow-up scan failed: {}", ex.getMessage());
            }
        }
    }

    public int recoverStuckSending() {
        int updated = 0;
        try {
            for (EmailRecord record : recordMapper.listStuckSending()) {
                Campaign campaign = campaignMapper.selectById(record.getCampaignId());
                String cStatus = campaign == null ? "" : campaign.statusValue();
                Map<String, Object> fields = new LinkedHashMap<>();
                if (cStatus.equals("running") || cStatus.equals("paused")) {
                    fields.put("status", "queued");
                    fields.put("send_error", "");
                    fields.put("updated_at", LocalDateTime.now());
                    recordMapper.updateSelective(record.getId(), fields);
                } else {
                    fields.put("status", "failed");
                    fields.put("send_error", "服务重启时发送中断，未确认送达；请人工核对");
                    fields.put("updated_at", LocalDateTime.now());
                    recordMapper.updateSelective(record.getId(), fields);
                }
                updated++;
            }
        } catch (Exception e) {
            return 0;
        }
        return updated;
    }

    public int followUpScan() {
        List<Map<String, Object>> rules = rulesService.snapshot();
        return followUpService.runFollowUpPass(rules, LocalDateTime.now());
    }

    /** One tick: enforce one outbound message per tick across all campaigns. */
    public void tick() {
        List<Campaign> running = campaignMapper.listByStatus("running");
        List<Map<String, Object>> rules = rulesService.snapshot();
        for (Campaign campaign : running) {
            if (stopped) return;
            Integer interval = processCampaign(campaign.getId(), rules, LocalDateTime.now());
            if (interval != null) {
                if (interval > 0) sleep(interval);
                return;
            }
        }
    }

    private void sleep(int seconds) {
        try { Thread.sleep(seconds * 1000L); } catch (InterruptedException e) { Thread.currentThread().interrupt(); }
    }

    /** Returns skip reason (Chinese) when the campaign must not send right now, else null. */
    public String scheduleBlock(Campaign campaign, List<Map<String, Object>> rules, LocalDateTime now) {
        if (campaign.getScheduledStartAt() != null && now.isBefore(campaign.getScheduledStartAt())) {
            return "定时发送未开始（" + campaign.getScheduledStartAt().format(java.time.format.DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm")) + "）";
        }
        Map<String, Object> window = new LinkedHashMap<>(rulesService.resolve(rules, "send_window", campaign.getId()));
        if (campaign.getSendWindowStart() != null && !campaign.getSendWindowStart().isEmpty()) {
            window.put("start", campaign.getSendWindowStart());
            window.put("enabled", true);
        }
        if (campaign.getSendWindowEnd() != null && !campaign.getSendWindowEnd().isEmpty()) {
            window.put("end", campaign.getSendWindowEnd());
            window.put("enabled", true);
        }
        if (campaign.getWeekdaysOnly() != null) window.put("weekdays_only", campaign.getWeekdaysOnly() != 0);
        if (!AutomationRulesService.inWindow(window, now)) {
            return "不在发送窗口（" + window.get("start") + "–" + window.get("end")
                    + (AutomationRulesService.toBool(window.getOrDefault("weekdays_only", true)) ? "，仅工作日" : "") + "）";
        }
        return null;
    }

    private void pause(Campaign campaign, String message) {
        Map<String, Object> fields = new LinkedHashMap<>();
        fields.put("status", "paused");
        fields.put("last_error", message);
        campaignMapper.updateSelective(campaign.getId(), fields);
        campaign.setStatus("paused");
        campaign.setLastError(message);
    }

    private void failRecord(EmailRecord record, String message) {
        Map<String, Object> fields = new LinkedHashMap<>();
        fields.put("status", "failed");
        fields.put("send_error", message);
        fields.put("updated_at", LocalDateTime.now());
        recordMapper.updateSelective(record.getId(), fields);
        record.setStatus("failed");
        record.setSendError(message);
    }

    private boolean completeIfDone(Campaign campaign) {
        long remaining = recordMapper.countCampaignByStatuses(campaign.getId(), List.of("queued", "sending"));
        if (remaining > 0) return false;
        long failed = recordMapper.countCampaignByStatuses(campaign.getId(), List.of("failed"));
        LocalDateTime now = LocalDateTime.now();
        Map<String, Object> fields = new LinkedHashMap<>();
        fields.put("status", "completed");
        fields.put("finished_at", now);
        fields.put("last_error", failed > 0 ? failed + " 封邮件发送失败，可重试" : "");
        campaignMapper.updateSelective(campaign.getId(), fields);
        campaign.setStatus("completed");
        campaign.setFinishedAt(now);
        return true;
    }

    private String resolveResumePath(Campaign campaign) {
        if (campaign.getResumeId() == null) return null;
        Resume resume = resumeMapper.selectById(campaign.getResumeId());
        if (resume == null || resume.getFilePath() == null || resume.getFilePath().isEmpty()) return null;
        return new java.io.File(resume.getFilePath()).isFile() ? resume.getFilePath() : null;
    }

    /** Send at most one queued email for the campaign; returns interval or null. */
    public Integer processCampaign(int campaignId, List<Map<String, Object>> rules, LocalDateTime now) {
        Campaign campaign = campaignMapper.selectById(campaignId);
        if (campaign == null || !"running".equals(campaign.statusValue())) return null;

        if (campaign.getDryRun() != null && campaign.getDryRun() != 0) {
            Map<String, Object> fields = new LinkedHashMap<>();
            fields.put("status", "completed");
            fields.put("finished_at", LocalDateTime.now());
            campaignMapper.updateSelective(campaignId, fields);
            return null;
        }

        Map<String, Object> config = appSettings.getEmailConfig();
        if (!appSettings.smtpConfigured(config)) {
            pause(campaign, "未配置发信邮箱");
            return null;
        }

        String blocked = scheduleBlock(campaign, rules, now);
        if (blocked != null) {
            Map<String, Object> fields = new LinkedHashMap<>();
            fields.put("last_error", blocked);
            campaignMapper.updateSelective(campaignId, fields);
            return null;
        }

        LocalDateTime dayStart = now.toLocalDate().atStartOfDay();
        long sentToday = recordMapper.countCampaignSentToday(campaignId, dayStart);
        Map<String, Object> limitRule = rulesService.resolve(rules, "daily_limit", campaignId);
        Integer ruleLimit = null;
        if (AutomationRulesService.toBool(limitRule.getOrDefault("enabled", true))) {
            int v = AutomationRulesService.toInt(limitRule.get("daily_limit"), 0);
            if (v > 0) ruleLimit = v;
        }
        int campaignLimit = campaign.getDailyLimit() == null || campaign.getDailyLimit() == 0 ? 20 : campaign.getDailyLimit();
        int dailyLimit = ruleLimit != null ? Math.min(campaignLimit, ruleLimit) : campaignLimit;
        if (sentToday >= dailyLimit) {
            pause(campaign, "每日发送上限已达，明日再启动");
            return null;
        }

        int globalLimit = AutomationRulesService.toInt(limitRule.get("daily_limit"), 0);
        if (globalLimit <= 0) globalLimit = AutomationRulesService.toInt(config.get("daily_limit"), 20);
        if (globalLimit <= 0) globalLimit = 20;
        long globalSent = recordMapper.countGlobalSentToday(dayStart);
        if (globalSent >= globalLimit) {
            pause(campaign, "全局每日发送上限已达（" + globalLimit + " 封），明日再启动");
            return null;
        }

        Integer nextId = recordMapper.selectFirstQueuedByCampaign(campaignId);
        if (nextId == null) {
            completeIfDone(campaign);
            return null;
        }
        EmailRecord record = recordMapper.selectById(nextId);
        if (record == null) return null;

        // Claim atomically before the network call.
        Map<String, Object> claim = new LinkedHashMap<>();
        claim.put("status", "sending");
        claim.put("updated_at", LocalDateTime.now());
        recordMapper.updateSelective(record.getId(), claim);
        record.setStatus("sending");

        int interval = Math.max(
                campaign.getIntervalSeconds() == null ? 0 : campaign.getIntervalSeconds(),
                AutomationRulesService.toInt(config.get("interval_seconds"), 0));

        Contact contact = contactMapper.selectById(record.getContactId());

        // Cross-campaign guard: never send the same person two different outreach emails.
        if (recordMapper.countOtherActiveOutreach(record.getContactId(), record.getId(),
                List.of("sending", "sent", "replied", "interview")) > 0) {
            failRecord(record, "该联系人已有其他触达记录，已跳过以避免重复发送");
            completeIfDone(campaign);
            return interval;
        }
        if (contact == null || contact.getEmail() == null || contact.getEmail().isEmpty()) {
            failRecord(record, "联系人邮箱缺失");
            completeIfDone(campaign);
            return interval;
        }

        String resumePath = resolveResumePath(campaign);
        if (record.getIsFollowUp() != null && record.getIsFollowUp() != 0 && record.getParentRecordId() != null) {
            EmailRecord parent = recordMapper.selectById(record.getParentRecordId());
            if (parent != null) {
                String attachment = followUpService.attachmentsFor(parent);
                if (attachment != null && !attachment.isEmpty()) resumePath = attachment;
            }
        }
        String companyOrName = (contact.getCompany() == null || contact.getCompany().isEmpty()) ? contact.getName() : contact.getCompany();
        String attachmentName = "简历_" + safeFilename(companyOrName) + ".pdf";

        try {
            smtp.sendMail(config, contact.getEmail(), record.getSubject() == null ? "" : record.getSubject(),
                    record.getBody() == null ? "" : record.getBody(),
                    resumePath, resumePath == null ? null : attachmentName, 20);
            Map<String, Object> ok = new LinkedHashMap<>();
            ok.put("status", "sent");
            LocalDateTime sentAt = LocalDateTime.now();
            ok.put("sent_at", sentAt);
            ok.put("send_error", "");
            if (record.getSource() == null) ok.put("source", "campaign");
            ok.put("updated_at", sentAt);
            recordMapper.updateSelective(record.getId(), ok);
            Map<String, Object> contactFields = new LinkedHashMap<>();
            contactFields.put("last_contacted_at", sentAt);
            contactMapper.updateLastContacted(contact.getId(), sentAt);
        } catch (Exception exc) {
            failRecord(record, smtp.safeError(exc, String.valueOf(config.get("password"))));
        }

        completeIfDone(campaign);
        return interval;
    }

    private static final java.util.regex.Pattern INVALID_FILENAME = java.util.regex.Pattern.compile("[<>:\"/\\\\|?*\\x00-\\x1f]");

    public static String safeFilename(String value) {
        String cleaned = INVALID_FILENAME.matcher(value == null ? "" : value).replaceAll("").trim();
        return cleaned.isEmpty() ? "公司" : cleaned;
    }
}
