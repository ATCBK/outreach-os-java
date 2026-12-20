package com.outreach;

import com.fasterxml.jackson.databind.JsonNode;
import com.outreach.entity.Contact;
import com.outreach.service.SignificanceService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.MvcResult;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** V6 §P3: campaigns draft → prepare (dry-run) → queued → start, records, significance. */
class CampaignsTest extends BaseIntegrationTest {

    private int templateA() throws Exception { return templateIdByStrategy("A"); }
    private int templateB() throws Exception { return templateIdByStrategy("B"); }

    @Test
    @DisplayName("creating a campaign yields a draft with dry-run defaults and schedule fields")
    void createCampaignDraft() throws Exception {
        int templateId = templateA();
        int companyId = createCompanyApi("Acme AI", "hr@acme.ai").get("id").asInt();

        MvcResult res = postJson("/api/campaigns", map(
                "name", "秋招活动",
                "company_ids", List.of(companyId),
                "template_ids", List.of(templateId),
                "send_window_start", "10:00",
                "send_window_end", "12:00",
                "weekdays_only", false,
                "scheduled_start_at", "2026-12-20T09:00:00"));
        assertEquals(201, res.getResponse().getStatus(), text(res));
        JsonNode c = json(res);
        assertEquals("draft", c.get("status").asText());
        assertTrue(c.get("dry_run").asBoolean());
        assertEquals("random", c.get("ab_mode").asText());
        assertEquals(20, c.get("daily_limit").asInt());
        assertEquals(45, c.get("interval_seconds").asInt());
        assertEquals("10:00", c.get("send_window_start").asText());
        assertEquals("12:00", c.get("send_window_end").asText());
        assertFalse(c.get("weekdays_only").asBoolean());
        assertEquals("2026-12-20T09:00:00", c.get("scheduled_start_at").asText());
        assertEquals(0, c.get("counts").get("total").asInt());
        assertTrue(c.get("variants").isArray());

        // Invalid schedules are rejected.
        MvcResult badWindow = postJson("/api/campaigns", map(
                "name", "Bad", "company_ids", List.of(companyId), "template_ids", List.of(templateId),
                "send_window_start", "12:00", "send_window_end", "10:00"));
        assertEquals(400, badWindow.getResponse().getStatus(), text(badWindow));

        MvcResult badFormat = postJson("/api/campaigns", map(
                "name", "Bad2", "company_ids", List.of(companyId), "template_ids", List.of(templateId),
                "send_window_start", "25:00"));
        assertEquals(400, badFormat.getResponse().getStatus(), text(badFormat));

        MvcResult missingName = postJson("/api/campaigns", map(
                "company_ids", List.of(companyId), "template_ids", List.of(templateId)));
        assertEquals(400, missingName.getResponse().getStatus(), text(missingName));

        MvcResult missingCompany = postJson("/api/campaigns", map(
                "name", "C", "company_ids", List.of(999999), "template_ids", List.of(templateId)));
        assertEquals(400, missingCompany.getResponse().getStatus(), text(missingCompany));

        // Draft updates are allowed; a prepared campaign only accepts dry_run.
        MvcResult updated = putJson("/api/campaigns/" + c.get("id").asInt(),
                map("send_window_start", "11:00", "weekdays_only", true));
        assertEquals(200, updated.getResponse().getStatus(), text(updated));
        assertEquals("11:00", json(updated).get("send_window_start").asText());
        assertTrue(json(updated).get("weekdays_only").asBoolean());
    }

    @Test
    @DisplayName("campaign creation rejects a follow-up template and non-bulk-ready templates with 400")
    void campaignRejectsFollowUpTemplate() throws Exception {
        int companyId = createCompanyApi("Acme AI", "hr@acme.ai").get("id").asInt();

        MvcResult followUp = postJson("/api/templates", map(
                "name", "FU",
                "subject_template", "Hello {{ contact_name }}",
                "body_template", "Follow up body",
                "template_type", "follow_up"));
        assertEquals(201, followUp.getResponse().getStatus(), text(followUp));
        int followUpId = json(followUp).get("id").asInt();

        MvcResult res = postJson("/api/campaigns", map(
                "name", "C", "company_ids", List.of(companyId), "template_ids", List.of(followUpId)));
        assertEquals(400, res.getResponse().getStatus(), text(res));
        assertTrue(json(res).get("detail").asText().contains("不能用于批量发送"), text(res));

        // C requires per-contact personalization → also rejected for batch sending.
        MvcResult cTpl = postJson("/api/campaigns", map(
                "name", "C2", "company_ids", List.of(companyId), "template_ids", List.of(templateIdByStrategy("C"))));
        assertEquals(400, cTpl.getResponse().getStatus(), text(cTpl));

        // Automatic follow-up template (seeded) is rejected too.
        int seededFollowUp = json(getReq("/api/templates?template_type=follow_up")).get(0).get("id").asInt();
        MvcResult seeded = postJson("/api/campaigns", map(
                "name", "C3", "company_ids", List.of(companyId), "template_ids", List.of(seededFollowUp)));
        assertEquals(400, seeded.getResponse().getStatus(), text(seeded));
    }

    @Test
    @DisplayName("/prepare generates dry-run records (status generated) for companies with a valid email")
    void prepareGeneratesDryRunRecords() throws Exception {
        int companyWithEmail = createCompanyApi("Acme AI", "hr@acme.ai").get("id").asInt();
        int companyWithoutEmail = createCompanyApi("NoMail Inc", null).get("id").asInt();
        int campaignId = json(postJson("/api/campaigns", map(
                "name", "P", "company_ids", List.of(companyWithEmail, companyWithoutEmail),
                "template_ids", List.of(templateA())))).get("id").asInt();

        MvcResult res = postJson("/api/campaigns/" + campaignId + "/prepare", null);
        assertEquals(200, res.getResponse().getStatus(), text(res));
        JsonNode counts = json(res);
        assertEquals(2, counts.get("total").asInt());
        assertEquals(1, counts.get("prepared").asInt());
        assertEquals(1, counts.get("skipped").asInt());
        assertEquals(0, counts.get("failed").asInt());

        JsonNode campaign = json(getReq("/api/campaigns/" + campaignId));
        assertEquals("prepared", campaign.get("status").asText());
        assertEquals(1, campaign.get("counts").get("total").asInt());
        assertEquals(1, campaign.get("counts").get("generated").asInt());
        assertEquals(0, campaign.get("counts").get("queued").asInt());

        JsonNode records = json(getReq("/api/campaigns/" + campaignId + "/records"));
        assertEquals(1, records.get("total").asInt());
        JsonNode item = records.get("items").get(0);
        assertEquals("generated", item.get("status").asText());
        assertEquals("Acme AI 招聘团队", item.get("contact_name").asText());
        assertEquals("hr@acme.ai", item.get("contact_email").asText());
        assertTrue(item.get("subject").asText().contains("Acme AI"), item.get("subject").asText());
        assertFalse(item.get("body").asText().contains("{{"), item.get("body").asText());
        assertTrue(item.get("body").asText().contains("我关注到Acme AI"), item.get("body").asText());

        // A contact row was created for the company lead.
        JsonNode contacts = json(getReq("/api/contacts?search=hr@acme.ai"));
        assertEquals(1, contacts.get("total").asInt());
        assertEquals("company-lead", contacts.get("items").get(0).get("tags").asText());
    }

    @Test
    @DisplayName("PUT dry_run=false on a prepared campaign switches generated records to queued (and back)")
    void toggleDryRunSwitchesRecordStatuses() throws Exception {
        int companyId = createCompanyApi("Acme AI", "hr@acme.ai").get("id").asInt();
        int campaignId = json(postJson("/api/campaigns", map(
                "name", "Switch", "company_ids", List.of(companyId),
                "template_ids", List.of(templateA())))).get("id").asInt();
        postJson("/api/campaigns/" + campaignId + "/prepare", null);

        MvcResult queued = putJson("/api/campaigns/" + campaignId, map("dry_run", false));
        assertEquals(200, queued.getResponse().getStatus(), text(queued));
        assertFalse(json(queued).get("dry_run").asBoolean());
        assertEquals("prepared", json(queued).get("status").asText());
        assertEquals(1, json(queued).get("counts").get("queued").asInt());
        assertEquals(0, json(queued).get("counts").get("generated").asInt());
        JsonNode rec = json(getReq("/api/campaigns/" + campaignId + "/records")).get("items").get(0);
        assertEquals("queued", rec.get("status").asText());

        MvcResult backToDry = putJson("/api/campaigns/" + campaignId, map("dry_run", true));
        assertEquals(200, backToDry.getResponse().getStatus(), text(backToDry));
        assertEquals(1, json(backToDry).get("counts").get("generated").asInt());
        assertEquals(0, json(backToDry).get("counts").get("queued").asInt());

        // Other edits are refused once prepared.
        MvcResult refused = putJson("/api/campaigns/" + campaignId, map("name", "Renamed"));
        assertEquals(400, refused.getResponse().getStatus(), text(refused));
        assertTrue(json(refused).get("detail").asText().contains("仅草稿状态可编辑"), text(refused));
    }

    @Test
    @DisplayName("/start on a dry-run campaign completes immediately; real start needs SMTP")
    void startDryRunCompletesImmediately() throws Exception {
        int companyId = createCompanyApi("Acme AI", "hr@acme.ai").get("id").asInt();
        int campaignId = json(postJson("/api/campaigns", map(
                "name", "Dry", "company_ids", List.of(companyId),
                "template_ids", List.of(templateA())))).get("id").asInt();

        // start without prepare auto-prepares first.
        MvcResult started = postJson("/api/campaigns/" + campaignId + "/start", null);
        assertEquals(200, started.getResponse().getStatus(), text(started));
        JsonNode body = json(started);
        assertEquals("completed", body.get("status").asText());
        assertNotNull(body.get("started_at").asText());
        assertNotNull(body.get("finished_at").asText());
        assertEquals(1, body.get("counts").get("generated").asInt());

        // A non-dry-run campaign cannot start without SMTP configuration.
        int companyId2 = createCompanyApi("Globex", "hr@globex.com").get("id").asInt();
        int realId = json(postJson("/api/campaigns", map(
                "name", "Real", "company_ids", List.of(companyId2),
                "template_ids", List.of(templateA()), "dry_run", false))).get("id").asInt();
        MvcResult real = postJson("/api/campaigns/" + realId + "/start", null);
        assertEquals(400, real.getResponse().getStatus(), text(real));
        assertEquals("未配置发信邮箱，请先在设置中配置 SMTP", json(real).get("detail").asText());
        assertEquals("prepared", json(getReq("/api/campaigns/" + realId)).get("status").asText());
    }

    @Test
    @DisplayName("GET /api/campaigns/{id}/records paginates and filters by status")
    void campaignRecordsPagination() throws Exception {
        int companyId = createCompanyApi("Acme AI", "hr@acme.ai").get("id").asInt();
        int campaignId = json(postJson("/api/campaigns", map(
                "name", "Page", "company_ids", List.of(companyId),
                "template_ids", List.of(templateA())))).get("id").asInt();
        postJson("/api/campaigns/" + campaignId + "/prepare", null);

        Contact contact = insertContactRow("附加联系人", "extra@example.com", "Acme AI", "recruiter", 0);
        for (int i = 0; i < 4; i++) {
            insertRecordRow(contact.getId(), templateA(), campaignId, i < 2 ? "sent" : "generated");
        }

        JsonNode page1 = json(getReq("/api/campaigns/" + campaignId + "/records?page=1&page_size=2"));
        assertEquals(5, page1.get("total").asInt());
        assertEquals(2, page1.get("items").size());
        assertEquals(3, page1.get("total_pages").asInt());
        assertTrue(page1.get("has_next").asBoolean());

        JsonNode generated = json(getReq("/api/campaigns/" + campaignId + "/records?status=generated"));
        assertEquals(3, generated.get("total").asInt());
        for (JsonNode item : generated.get("items")) assertEquals("generated", item.get("status").asText());

        JsonNode sent = json(getReq("/api/campaigns/" + campaignId + "/records?status=SENT"));
        assertEquals(2, sent.get("total").asInt());

        assertEquals(422, getReq("/api/campaigns/" + campaignId + "/records?page=0").getResponse().getStatus());
        assertEquals(422, getReq("/api/campaigns/" + campaignId + "/records?page_size=500").getResponse().getStatus());
    }

    @Test
    @DisplayName("significance with small samples is not significant and reports per-variant counts")
    void significanceSmallSamplesNotSignificant() throws Exception {
        int a = templateA();
        int b = templateB();
        int companyId = createCompanyApi("Acme AI", "hr@acme.ai").get("id").asInt();
        int campaignId = json(postJson("/api/campaigns", map(
                "name", "AB", "company_ids", List.of(companyId),
                "template_ids", List.of(a, b), "dry_run", true))).get("id").asInt();

        Contact contact = insertContactRow("X", "x@example.com", null, "general", 0);
        insertRecordRow(contact.getId(), a, campaignId, "replied", LocalDateTime.now(), 0, null, 0);
        insertRecordRow(contact.getId(), a, campaignId, "sent", LocalDateTime.now(), 0, null, 0);
        insertRecordRow(contact.getId(), b, campaignId, "sent", LocalDateTime.now(), 0, null, 0);
        insertRecordRow(contact.getId(), b, campaignId, "sent", LocalDateTime.now(), 0, null, 0);

        MvcResult res = postJson("/api/campaigns/" + campaignId + "/significance", null);
        assertEquals(200, res.getResponse().getStatus(), text(res));
        JsonNode result = json(res);
        assertEquals(0.05, result.get("alpha").asDouble(), 1e-9);
        assertEquals(4, result.get("total_sent").asInt());
        assertEquals(1, result.get("total_replied").asInt());
        assertEquals(2, result.get("variants").size());
        assertFalse(result.get("significant").asBoolean());
        assertTrue(result.get("p_value").asDouble() >= 0.05);
        assertNotNull(result.get("leader"));
        assertFalse(result.get("message").asText().isEmpty());
    }

    @Test
    @DisplayName("significance matches the two-proportion z-test reference values (20/100 vs 2/25)")
    void significanceKnownValuesAndZHelper() throws Exception {
        double[] zp = SignificanceService.twoProportionZ(20, 100, 2, 25);
        assertEquals(1.41, zp[0], 0.02);
        assertEquals(0.1587, zp[1], 0.005);
        double[] equal = SignificanceService.twoProportionZ(5, 10, 5, 10);
        assertEquals(0.0, equal[0], 1e-9);
        // Python's math.erf gives exactly 1.0 here; the Abramowitz-Stegun
        // approximation in SignificanceService returns 0.999999999 (delta 1e-9).
        assertEquals(1.0, equal[1], 1e-6);
        double[] empty = SignificanceService.twoProportionZ(0, 0, 1, 1);
        assertEquals(0.0, empty[0], 1e-9);
        assertEquals(1.0, empty[1], 1e-9);

        int a = templateA();
        int b = templateB();
        int companyId = createCompanyApi("Acme AI", "hr@acme.ai").get("id").asInt();
        int campaignId = json(postJson("/api/campaigns", map(
                "name", "BigAB", "company_ids", List.of(companyId),
                "template_ids", List.of(a, b), "dry_run", true))).get("id").asInt();
        Contact contact = insertContactRow("X", "x@example.com", null, "general", 0);
        for (int i = 0; i < 20; i++) insertRecordRow(contact.getId(), a, campaignId, "replied");
        for (int i = 0; i < 80; i++) insertRecordRow(contact.getId(), a, campaignId, "sent");
        for (int i = 0; i < 2; i++) insertRecordRow(contact.getId(), b, campaignId, "replied");
        for (int i = 0; i < 23; i++) insertRecordRow(contact.getId(), b, campaignId, "sent");

        JsonNode result = json(postJson("/api/campaigns/" + campaignId + "/significance", null));
        assertEquals(125, result.get("total_sent").asInt());
        assertEquals(22, result.get("total_replied").asInt());
        assertEquals(1.41, result.get("z").asDouble(), 0.02);
        assertEquals(0.1587, result.get("p_value").asDouble(), 0.005);
        assertFalse(result.get("significant").asBoolean());
        assertEquals(a, result.get("leader").get("template_id").asInt());
    }
}
