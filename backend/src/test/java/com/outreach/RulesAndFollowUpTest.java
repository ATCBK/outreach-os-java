package com.outreach;

import com.fasterxml.jackson.databind.JsonNode;
import com.outreach.entity.Contact;
import com.outreach.entity.EmailRecord;
import com.outreach.service.AutomationRulesService;
import com.outreach.service.FollowUpService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.web.servlet.MvcResult;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** V6 §P5/P7: automation rules CRUD + pure rule helpers, automatic follow-up pass. */
class RulesAndFollowUpTest extends BaseIntegrationTest {

    @Autowired private FollowUpService followUpService;

    // ------------------------------------------------------------------
    // Rules API
    // ------------------------------------------------------------------

    @Test
    @DisplayName("GET /api/automation-rules resolves defaults for every rule type")
    void rulesListResolvesDefaults() throws Exception {
        JsonNode body = json(getReq("/api/automation-rules"));
        assertEquals(4, body.get("rules").size());
        JsonNode resolved = body.get("resolved");
        assertEquals("09:00", resolved.get("send_window").get("start").asText());
        assertEquals("18:00", resolved.get("send_window").get("end").asText());
        assertEquals(20, resolved.get("daily_limit").get("daily_limit").asInt());
        assertEquals(30, resolved.get("follow_up").get("delay_days").asInt());
        assertEquals("natural", resolved.get("follow_up").get("count_mode").asText());
        assertEquals(1, resolved.get("follow_up").get("max_follow_ups").asInt());
        assertEquals(0.05, resolved.get("significance").get("alpha").asDouble(), 1e-9);
        assertEquals(20, body.get("defaults").get("daily_limit").get("daily_limit").asInt());
    }

    @Test
    @DisplayName("PUT upserts a global override, merging defaults; DELETE reverts to the default")
    void putAndDeleteRule() throws Exception {
        MvcResult put = putJson("/api/automation-rules", map(
                "rule_type", "daily_limit", "scope", "global", "config", map("daily_limit", 5)));
        assertEquals(200, put.getResponse().getStatus(), text(put));
        JsonNode saved = json(put);
        assertEquals("daily_limit", saved.get("rule_type").asText());
        assertEquals(5, saved.get("config").get("daily_limit").asInt());
        assertTrue(saved.get("config").get("enabled").asBoolean(), "default keys are merged in");
        assertTrue(saved.get("enabled").asBoolean());

        assertEquals(5, json(getReq("/api/automation-rules")).get("resolved").get("daily_limit").get("daily_limit").asInt());
        assertEquals(5, json(getReq("/api/bootstrap")).get("rules").get("daily_limit").get("daily_limit").asInt());

        // Updating the same (type, scope) replaces the row instead of duplicating it.
        JsonNode updated = json(putJson("/api/automation-rules", map(
                "rule_type", "follow_up", "scope", "global",
                "config", map("delay_days", 7, "enabled", false))));
        json(putJson("/api/automation-rules", map(
                "rule_type", "follow_up", "scope", "global", "config", map("delay_days", 9))));
        JsonNode rules = json(getReq("/api/automation-rules"));
        List<JsonNode> followUpGlobal = new ArrayList<>();
        for (JsonNode r : rules.get("rules")) {
            if ("follow_up".equals(r.get("rule_type").asText()) && "global".equals(r.get("scope").asText())) {
                followUpGlobal.add(r);
            }
        }
        assertEquals(1, followUpGlobal.size());
        assertEquals(9, rules.get("resolved").get("follow_up").get("delay_days").asInt());

        MvcResult del = deleteReq("/api/automation-rules/" + updated.get("id").asInt());
        assertEquals(204, del.getResponse().getStatus());
        assertEquals(30, json(getReq("/api/automation-rules")).get("resolved").get("follow_up").get("delay_days").asInt());

        assertEquals(404, deleteReq("/api/automation-rules/999999").getResponse().getStatus());
    }

    @Test
    @DisplayName("campaign-scoped rule overrides global and is only resolved for that campaign id")
    void campaignScopeWins() throws Exception {
        int templateId = templateIdByStrategy("A");
        int companyId = createCompanyApi("Acme AI", "hr@acme.ai").get("id").asInt();
        int campaignId = json(postJson("/api/campaigns", map(
                "name", "C", "template_ids", List.of(templateId), "company_ids", List.of(companyId))))
                .get("id").asInt();

        MvcResult put = putJson("/api/automation-rules", map(
                "rule_type", "send_window", "scope", "campaign:" + campaignId,
                "config", map("start", "20:00", "end", "22:00")));
        assertEquals(200, put.getResponse().getStatus(), text(put));

        List<Map<String, Object>> snap = rulesService.snapshot();
        assertEquals("09:00", rulesService.resolve(snap, "send_window", null).get("start"));
        Map<String, Object> scoped = rulesService.resolve(snap, "send_window", campaignId);
        assertEquals("20:00", scoped.get("start"));
        assertEquals("22:00", scoped.get("end"));
        assertEquals(true, scoped.get("weekdays_only"));
        // Global resolved view in the API is unaffected by the campaign scope.
        JsonNode resolved = json(getReq("/api/automation-rules")).get("resolved");
        assertEquals("09:00", resolved.get("send_window").get("start").asText());
    }

    @Test
    @DisplayName("invalid rule configs and scopes are rejected with 400")
    void invalidRuleConfigsRejected() throws Exception {
        List<Map<String, Object>> cases = List.of(
                map("rule_type", "send_window", "scope", "global", "config", map("start", "25:00", "end", "18:00")),
                map("rule_type", "send_window", "scope", "global", "config", map("start", "18:00", "end", "09:00")),
                map("rule_type", "daily_limit", "scope", "global", "config", map("daily_limit", 0)),
                map("rule_type", "significance", "scope", "global", "config", map("alpha", 1.5)),
                map("rule_type", "follow_up", "scope", "global", "config", map("delay_days", -1)),
                map("rule_type", "follow_up", "scope", "global", "config", map("count_mode", "weekly")),
                map("rule_type", "unknown", "scope", "global", "config", map()),
                map("rule_type", "daily_limit", "scope", "team:1", "config", map("daily_limit", 3)),
                map("rule_type", "daily_limit", "scope", "campaign:abc", "config", map("daily_limit", 3)),
                map("rule_type", "daily_limit", "scope", "global", "config", "not-an-object"));
        for (Map<String, Object> payload : cases) {
            MvcResult res = putJson("/api/automation-rules", payload);
            assertEquals(400, res.getResponse().getStatus(), payload + " -> " + text(res));
        }
    }

    // ------------------------------------------------------------------
    // Pure rule helpers
    // ------------------------------------------------------------------

    @Test
    @DisplayName("AutomationRulesService.inWindow handles weekdays, boundaries and overnight windows")
    void inWindowFixedTimes() {
        Map<String, Object> cfg = map("start", "09:00", "end", "18:00", "weekdays_only", true, "enabled", true);
        assertTrue(AutomationRulesService.inWindow(cfg, LocalDateTime.of(2026, 12, 14, 10, 0)));  // Monday
        assertTrue(AutomationRulesService.inWindow(cfg, LocalDateTime.of(2026, 12, 14, 9, 0)));
        assertFalse(AutomationRulesService.inWindow(cfg, LocalDateTime.of(2026, 12, 14, 18, 0))); // end exclusive
        assertFalse(AutomationRulesService.inWindow(cfg, LocalDateTime.of(2026, 12, 14, 8, 59)));
        assertFalse(AutomationRulesService.inWindow(cfg, LocalDateTime.of(2026, 12, 19, 10, 0))); // Saturday
        assertTrue(AutomationRulesService.inWindow(map("start", "09:00", "end", "18:00", "enabled", false),
                LocalDateTime.of(2026, 12, 19, 3, 0)));

        Map<String, Object> weekend = map("start", "09:00", "end", "18:00", "weekdays_only", false);
        assertTrue(AutomationRulesService.inWindow(weekend, LocalDateTime.of(2026, 12, 12, 10, 0))); // Saturday

        Map<String, Object> overnight = map("start", "22:00", "end", "06:00", "weekdays_only", false);
        assertTrue(AutomationRulesService.inWindow(overnight, LocalDateTime.of(2026, 12, 9, 23, 0)));
        assertTrue(AutomationRulesService.inWindow(overnight, LocalDateTime.of(2026, 12, 10, 5, 0)));
        assertFalse(AutomationRulesService.inWindow(overnight, LocalDateTime.of(2026, 12, 10, 12, 0)));

        Map<String, Object> always = map("start", "09:00", "end", "09:00", "weekdays_only", false);
        assertTrue(AutomationRulesService.inWindow(always, LocalDateTime.of(2026, 12, 9, 3, 30)));
    }

    @Test
    @DisplayName("businessDaysBetween counts Mon–Fri days; followUpReady handles natural and business modes")
    void followUpReadyAndBusinessDays() {
        // Wed 2026-12-09 → Mon 2026-12-14: Thu, Fri, Mon = 3 weekdays.
        assertEquals(3, AutomationRulesService.businessDaysBetween(
                LocalDateTime.of(2026, 12, 9, 10, 0), LocalDateTime.of(2026, 12, 14, 10, 0)));
        // Sat → Sun spans no weekdays.
        assertEquals(0, AutomationRulesService.businessDaysBetween(
                LocalDateTime.of(2026, 12, 12, 10, 0), LocalDateTime.of(2026, 12, 13, 10, 0)));
        assertEquals(0, AutomationRulesService.businessDaysBetween(
                LocalDateTime.of(2026, 12, 14, 10, 0), LocalDateTime.of(2026, 12, 14, 10, 0)));

        EmailRecord rec = new EmailRecord();
        rec.setIsFollowUp(0);
        rec.setSentAt(LocalDateTime.of(2026, 11, 30, 10, 0)); // Monday
        LocalDateTime now = LocalDateTime.of(2026, 12, 14, 10, 0); // Monday, 14 days later (10 weekdays)

        Map<String, Object> natural = map("delay_days", 10, "count_mode", "natural", "enabled", true);
        Map<String, Object> business = map("delay_days", 10, "count_mode", "business", "enabled", true);
        assertTrue(AutomationRulesService.followUpReady(rec, natural, now));
        assertFalse(AutomationRulesService.followUpReady(rec, map("delay_days", 20, "count_mode", "natural", "enabled", true), now));
        assertTrue(AutomationRulesService.followUpReady(rec, business, now));
        assertFalse(AutomationRulesService.followUpReady(rec, map("delay_days", 11, "count_mode", "business", "enabled", true), now));
        assertFalse(AutomationRulesService.followUpReady(rec, map("delay_days", 10, "count_mode", "natural", "enabled", false), now));

        EmailRecord followed = new EmailRecord();
        followed.setIsFollowUp(0);
        followed.setSentAt(rec.getSentAt());
        followed.setFollowedUpAt(LocalDateTime.of(2026, 12, 1, 0, 0));
        assertFalse(AutomationRulesService.followUpReady(followed, natural, now));

        EmailRecord noSent = new EmailRecord();
        noSent.setIsFollowUp(0);
        assertFalse(AutomationRulesService.followUpReady(noSent, natural, now));

        EmailRecord followUpRecord = new EmailRecord();
        followUpRecord.setIsFollowUp(1);
        followUpRecord.setSentAt(rec.getSentAt());
        assertFalse(AutomationRulesService.followUpReady(followUpRecord, natural, now));
    }

    // ------------------------------------------------------------------
    // Follow-up pass
    // ------------------------------------------------------------------

    private String insertCampaign(String name) {
        LocalDateTime now = LocalDateTime.now();
        jdbcTemplate.update(
                "INSERT INTO campaigns (name, status, template_ids, company_ids, ab_mode, daily_limit, interval_seconds, "
                        + "dry_run, weekdays_only, created_at) VALUES (?, 'paused', '[]', '[]', 'random', 20, 45, 1, 1, ?)",
                name, now);
        return "ok";
    }

    private List<Map<String, Object>> followUpRules(int delayDays, int maxFollowUps, boolean enabled) {
        List<Map<String, Object>> rules = new ArrayList<>();
        rules.add(map(
                "id", 1, "rule_type", "follow_up", "scope", "global",
                "config", map("delay_days", delayDays, "count_mode", "natural", "max_follow_ups", maxFollowUps,
                        "template_id", null, "pending_cap", 5, "enabled", enabled),
                "enabled", enabled));
        return rules;
    }

    private EmailRecord seedSentRecord(int campaignId, String email, int daysAgo, String status) {
        Contact contact = insertContactRow("李四", email, "某公司", "general", 0);
        // One extra minute: MySQL DATETIME(0) rounds fractional seconds, and the
        // pass runs against a slightly later wall clock.
        return insertRecordRow(contact.getId(), null, campaignId, status,
                LocalDateTime.now().minusDays(daysAgo).minusMinutes(1), 0, null, 0);
    }

    private int campaignIdByStatus(String status) {
        Integer id = jdbcTemplate.queryForObject(
                "SELECT id FROM campaigns WHERE status = ? ORDER BY id DESC LIMIT 1", Integer.class, status);
        return id == null ? 0 : id;
    }

    @Test
    @DisplayName("runFollowUpPass creates one queued follow-up and stamps followed_up_at on the parent")
    void followUpPassCreatesOneAndStampsParent() {
        insertCampaign("测试活动");
        EmailRecord parent = seedSentRecord(campaignIdByStatus("paused"), "f@example.com", 40, "sent");

        int created = followUpService.runFollowUpPass(followUpRules(30, 1, true), LocalDateTime.now());
        assertEquals(1, created);

        List<EmailRecord> kids = recordMapper.listByContact(parent.getContactId());
        List<EmailRecord> followUps = new ArrayList<>();
        for (EmailRecord r : kids) if (r.getId() != parent.getId()) followUps.add(r);
        assertEquals(1, followUps.size());
        EmailRecord kid = followUps.get(0);
        assertEquals("queued", kid.getStatus());
        assertEquals(1, kid.getIsFollowUp());
        assertEquals("auto_follow_up", kid.getSource());
        assertEquals(parent.getId(), kid.getParentRecordId());
        assertEquals(parent.getContactId(), kid.getContactId());
        assertNotNull(kid.getTemplateId(), "follow-up uses the follow-up template");
        assertTrue(kid.getBody().contains("李四"), kid.getBody());
        assertFalse(kid.getSubject().contains("{{"), kid.getSubject());
        assertFalse(kid.getBody().contains("{{"), kid.getBody());

        EmailRecord refreshed = recordMapper.selectById(parent.getId());
        assertNotNull(refreshed.getFollowedUpAt());
    }

    @Test
    @DisplayName("a second pass does not duplicate the follow-up")
    void secondPassDoesNotDuplicate() {
        insertCampaign("测试活动");
        EmailRecord parent = seedSentRecord(campaignIdByStatus("paused"), "g@example.com", 40, "sent");

        assertEquals(1, followUpService.runFollowUpPass(followUpRules(30, 1, true), LocalDateTime.now()));
        assertEquals(0, followUpService.runFollowUpPass(followUpRules(30, 1, true), LocalDateTime.now()));
        assertEquals(2, recordMapper.listByContact(parent.getContactId()).size());

        // Even if the bookkeeping stamp was lost, the live queued kid blocks a second one.
        jdbcTemplate.update("UPDATE email_records SET followed_up_at = NULL WHERE id = ?", parent.getId());
        assertEquals(0, followUpService.runFollowUpPass(followUpRules(30, 3, true), LocalDateTime.now()));
        assertEquals(2, recordMapper.listByContact(parent.getContactId()).size());
    }

    @Test
    @DisplayName("a contact who replied is never followed up; the stop mark is persisted")
    void repliedContactIsNotFollowedUp() {
        insertCampaign("测试活动");
        EmailRecord parent = seedSentRecord(campaignIdByStatus("paused"), "h@example.com", 40, "sent");
        insertRecordRow(parent.getContactId(), null, null, "replied",
                LocalDateTime.now().minusDays(1), 0, null, 0);

        assertEquals(0, followUpService.runFollowUpPass(followUpRules(30, 1, true), LocalDateTime.now()));
        assertEquals(2, recordMapper.listByContact(parent.getContactId()).size(), "parent + reply only");
        assertNotNull(recordMapper.selectById(parent.getId()).getFollowedUpAt());
    }

    @Test
    @DisplayName("follow-up respects delay_days, disabled rule and business-day mode")
    void followUpGuards() {
        insertCampaign("测试活动");
        int campaignId = campaignIdByStatus("paused");

        // Too recent for delay_days=30.
        EmailRecord recent = seedSentRecord(campaignId, "r1@example.com", 10, "sent");
        assertEquals(0, followUpService.runFollowUpPass(followUpRules(30, 1, true), LocalDateTime.now()));
        assertNull(recordMapper.selectById(recent.getId()).getFollowedUpAt());
        // Delay satisfied.
        assertEquals(1, followUpService.runFollowUpPass(followUpRules(10, 1, true), LocalDateTime.now()));

        // Disabled rule creates nothing.
        EmailRecord other = seedSentRecord(campaignId, "r2@example.com", 40, "sent");
        assertEquals(0, followUpService.runFollowUpPass(followUpRules(30, 1, false), LocalDateTime.now()));
        assertNull(recordMapper.selectById(other.getId()).getFollowedUpAt());

        // Business-day mode: Friday 18:00 → Sunday 18:00 has zero weekdays → not due.
        EmailRecord friday = seedSentRecord(campaignId, "r3@example.com", 2, "sent");
        LocalDateTime fri = LocalDateTime.of(2026, 12, 11, 18, 0);
        jdbcTemplate.update("UPDATE email_records SET sent_at = ? WHERE id = ?", fri, friday.getId());
        jdbcTemplate.update("UPDATE email_records SET followed_up_at = NULL WHERE id = ?", other.getId());
        jdbcTemplate.update("DELETE FROM email_records WHERE contact_id = ? AND parent_record_id IS NOT NULL", recent.getContactId());
        List<Map<String, Object>> businessRules = new ArrayList<>();
        businessRules.add(map("rule_type", "follow_up", "scope", "global",
                "config", map("delay_days", 1, "count_mode", "business", "max_follow_ups", 1, "enabled", true),
                "enabled", true));
        // Disable the global-scope pass for the earlier records by stamping them out of the way.
        jdbcTemplate.update("UPDATE email_records SET followed_up_at = ? WHERE id IN (?, ?)",
                LocalDateTime.now(), recent.getId(), other.getId());
        assertEquals(0, followUpService.runFollowUpPass(businessRules, fri.plusDays(2)));
        assertNull(recordMapper.selectById(friday.getId()).getFollowedUpAt());

        // Wed 2026-12-09 10:00 → Fri 2026-12-11 10:00: 2 weekdays → due at delay=2.
        LocalDateTime wed = LocalDateTime.of(2026, 12, 9, 10, 0);
        jdbcTemplate.update("UPDATE email_records SET sent_at = ? WHERE id = ?", wed, friday.getId());
        businessRules.get(0).put("config", map("delay_days", 2, "count_mode", "business",
                "max_follow_ups", 1, "enabled", true));
        assertEquals(1, followUpService.runFollowUpPass(businessRules, wed.plusDays(2)));
        assertEquals(2, recordMapper.listByContact(friday.getContactId()).size());
    }

    @Test
    @DisplayName("follow-up ignores demo records and records without sent_at")
    void followUpSkipsDemoAndUnsent() {
        insertCampaign("测试活动");
        int campaignId = campaignIdByStatus("paused");
        Contact contact = insertContactRow("演示", "demo@example.com", null, "general", 1);
        insertRecordRow(contact.getId(), null, campaignId, "sent",
                LocalDateTime.now().minusDays(40), 0, null, 1);
        insertRecordRow(contact.getId(), null, campaignId, "sent", null, 0, null, 0);

        assertEquals(0, followUpService.runFollowUpPass(followUpRules(30, 1, true), LocalDateTime.now()));
        // Only the two original rows exist.
        assertEquals(2, recordMapper.listByContact(contact.getId()).size());
    }

    @Test
    @DisplayName("rule rows in DB drive the pass through snapshot/resolveFor (seeded + updated via API)")
    void followUpUsesResolvedRulesFromApi() throws Exception {
        insertCampaign("测试活动");
        EmailRecord parent = seedSentRecord(campaignIdByStatus("paused"), "api@example.com", 40, "sent");

        // Default delay_days=30 → due. Override via API to 60 → not due.
        MvcResult put = putJson("/api/automation-rules", map(
                "rule_type", "follow_up", "scope", "global", "config", map("delay_days", 60)));
        assertEquals(200, put.getResponse().getStatus(), text(put));
        assertEquals(0, followUpService.runFollowUpPass(rulesService.snapshot(), LocalDateTime.now()));

        putJson("/api/automation-rules", map(
                "rule_type", "follow_up", "scope", "global", "config", map("delay_days", 30)));
        assertEquals(1, followUpService.runFollowUpPass(rulesService.snapshot(), LocalDateTime.now()));
        assertEquals(2, recordMapper.listByContact(parent.getContactId()).size());
    }
}
