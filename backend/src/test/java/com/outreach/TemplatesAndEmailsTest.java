package com.outreach;

import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.MvcResult;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;

/** V6 §P2/P4: template listing, rendering, record lifecycle, status checkboxes, stats. */
class TemplatesAndEmailsTest extends BaseIntegrationTest {

    @Test
    @DisplayName("GET /api/templates defaults to the six initial A–F templates with expected bulk_ready flags")
    void templatesDefaultToInitialSix() throws Exception {
        MvcResult res = getReq("/api/templates");
        assertEquals(200, res.getResponse().getStatus());
        JsonNode rows = json(res);
        assertEquals(6, rows.size());

        Map<String, Boolean> bulkReady = new HashMap<>();
        for (JsonNode t : rows) {
            assertEquals("initial", t.get("template_type").asText());
            bulkReady.put(t.get("strategy_type").asText(), t.get("bulk_ready").asBoolean());
        }
        assertEquals(Map.of("A", true, "B", true, "C", false, "D", false, "E", false, "F", true), bulkReady);
    }

    @Test
    @DisplayName("template_type=all includes the follow-up template; template_type=follow_up returns only it")
    void templateTypeAllIncludesFollowUp() throws Exception {
        JsonNode all = json(getReq("/api/templates?template_type=all"));
        assertEquals(7, all.size());
        int followUpCount = 0;
        for (JsonNode t : all) {
            if ("follow_up".equals(t.get("template_type").asText())) {
                followUpCount++;
                assertFalse(t.get("bulk_ready").asBoolean());
            }
        }
        assertEquals(1, followUpCount);

        JsonNode follow = json(getReq("/api/templates?template_type=follow_up"));
        assertEquals(1, follow.size());
        assertEquals("follow_up", follow.get(0).get("template_type").asText());
        assertEquals("自动跟进模板", follow.get(0).get("name").asText());

        JsonNode initial = json(getReq("/api/templates?template_type=initial"));
        assertEquals(6, initial.size());
    }

    @Test
    @DisplayName("POST /api/emails/generate with strategy C and missing personalization variables returns 422")
    void generateWithStrategyCRequiresPersonalizationVariables() throws Exception {
        JsonNode contact = createContactApi("王五", "wangwu@example.com");
        int templateC = templateIdByStrategy("C");

        MvcResult missing = postJson("/api/emails/generate", map(
                "contact_id", contact.get("id").asInt(),
                "template_id", templateC,
                "use_ai_enhancement", false));
        assertEquals(422, missing.getResponse().getStatus(), text(missing));
        String detail = json(missing).get("detail").asText();
        assertTrue(detail.contains("缺少个性化变量"), detail);
        assertTrue(detail.contains("specific_article"), detail);

        MvcResult partial = postJson("/api/emails/generate", map(
                "contact_id", contact.get("id").asInt(),
                "template_id", templateC,
                "custom_variables", map("specific_article", "文章"),
                "use_ai_enhancement", false));
        assertEquals(422, partial.getResponse().getStatus(), text(partial));
        assertTrue(json(partial).get("detail").asText().contains("specific_view"));
    }

    @Test
    @DisplayName("template rendering substitutes {{ my_name }} and {{ contact_company }} without AI")
    void templateRenderingReplacesVariables() throws Exception {
        JsonNode contact = createContactApi(map(
                "name", "李四", "email", "lisi@example.com", "company", "星河智能", "category", "recruiter"));
        int templateA = templateIdByStrategy("A");

        MvcResult res = postJson("/api/emails/generate", map(
                "contact_id", contact.get("id").asInt(),
                "template_id", templateA,
                "use_ai_enhancement", false));
        assertEquals(200, res.getResponse().getStatus(), text(res));
        JsonNode body = json(res);
        String text = body.get("subject").asText() + "\n" + body.get("body").asText();
        assertFalse(text.contains("{{"), "unrendered placeholder left in: " + text);
        assertTrue(body.get("body").asText().contains("我是滕昌保"), body.get("body").asText());
        assertTrue(body.get("body").asText().contains("https://github.com/ATCBK"), body.get("body").asText());
        assertEquals("A 标准版", body.get("template_used").asText());
        assertFalse(body.get("ai_enhanced").asBoolean());
        assertTrue(body.has("ai_provider"));

        // Rendering bumps usage_count on the template.
        JsonNode tpl = json(getReq("/api/templates/" + templateA));
        assertEquals(1, tpl.get("usage_count").asInt());
    }

    @Test
    @DisplayName("generate with strategy C succeeds once every personalization variable is supplied")
    void generateWithStrategyCSucceedsWithVariables() throws Exception {
        JsonNode contact = createContactApi("赵六", "zhaoliu@example.com");
        int templateC = templateIdByStrategy("C");
        MvcResult res = postJson("/api/emails/generate", map(
                "contact_id", contact.get("id").asInt(),
                "template_id", templateC,
                "custom_variables", map(
                        "specific_article", "《Agent 工程实践》",
                        "specific_view", "失败恢复设计",
                        "specific_question", "如何做幂等？"),
                "use_ai_enhancement", false));
        assertEquals(200, res.getResponse().getStatus(), text(res));
        String body = json(res).get("body").asText();
        assertTrue(body.contains("《Agent 工程实践》"), body);
        assertTrue(body.contains("失败恢复设计"), body);
        assertTrue(body.contains("如何做幂等？"), body);
    }

    @Test
    @DisplayName("POST /api/emails/records creates a draft; list exposes lowercase status")
    void createRecordDefaultDraftAndLowercaseStatus() throws Exception {
        JsonNode contact = createContactApi("张三", "zhangsan@example.com");
        MvcResult created = postJson("/api/emails/records", map(
                "contact_id", contact.get("id").asInt(),
                "subject", "Hello",
                "body", "Body"));
        assertEquals(201, created.getResponse().getStatus(), text(created));
        JsonNode record = json(created);
        assertEquals("draft", record.get("status").asText());
        assertEquals("Hello", record.get("subject").asText());
        assertTrue(record.get("id").asInt() > 0);

        JsonNode list = json(getReq("/api/emails/records"));
        assertEquals(1, list.get("total").asInt());
        JsonNode item = list.get("items").get(0);
        assertEquals("draft", item.get("status").asText());
        assertEquals("unchecked", item.get("delivery_view").asText());
        assertEquals("none", item.get("reply_view").asText());
        assertEquals("草稿", item.get("status_label").asText());
        assertEquals("张三", item.get("contact_name").asText());
        assertEquals("zhangsan@example.com", item.get("contact_email").asText());
        assertFalse(item.get("is_follow_up").asBoolean());
    }

    @Test
    @DisplayName("PATCH delivery on a non-sent record returns 409")
    void deliveryPatchOnDraftReturnsConflict() throws Exception {
        JsonNode contact = createContactApi("张三", "zhangsan@example.com");
        JsonNode record = json(postJson("/api/emails/records", map(
                "contact_id", contact.get("id").asInt(), "subject", "S", "body", "B")));
        int id = record.get("id").asInt();

        MvcResult res = patchJson("/api/emails/records/" + id + "/delivery", map("status", "delivered"));
        assertEquals(409, res.getResponse().getStatus(), text(res));
        assertNotNull(json(res).get("detail").asText());

        // Reply checkbox likewise requires a delivered/sent message.
        MvcResult reply = patchJson("/api/emails/records/" + id + "/reply", map("status", "replied"));
        assertEquals(409, reply.getResponse().getStatus(), text(reply));

        // Invalid checkbox values are rejected with 422.
        MvcResult invalid = patchJson("/api/emails/records/" + id + "/delivery", map("status", "bogus"));
        assertEquals(422, invalid.getResponse().getStatus(), text(invalid));
    }

    @Test
    @DisplayName("mark-sent is idempotent: repeated calls keep status sent and the first sent_at")
    void markSentIsIdempotent() throws Exception {
        JsonNode contact = createContactApi("张三", "zhangsan@example.com");
        int id = json(postJson("/api/emails/records", map(
                "contact_id", contact.get("id").asInt(), "subject", "S", "body", "B"))).get("id").asInt();

        MvcResult first = postJson("/api/emails/records/" + id + "/mark-sent", null);
        assertEquals(200, first.getResponse().getStatus(), text(first));
        JsonNode firstBody = json(first);
        assertEquals("sent", firstBody.get("status").asText());
        String sentAt = firstBody.get("sent_at").asText();
        assertFalse(sentAt.isEmpty());

        Thread.sleep(1100);
        MvcResult second = postJson("/api/emails/records/" + id + "/mark-sent", null);
        assertEquals(200, second.getResponse().getStatus(), text(second));
        JsonNode secondBody = json(second);
        assertEquals("sent", secondBody.get("status").asText());
        assertEquals(sentAt, secondBody.get("sent_at").asText(), "sent_at must not be overwritten");

        // The list view derives delivered/pending views from status.
        JsonNode item = json(getReq("/api/emails/records")).get("items").get(0);
        assertEquals("sent", item.get("status").asText());
        assertEquals("delivered", item.get("delivery_view").asText());
        assertEquals("none", item.get("reply_view").asText());
    }

    @Test
    @DisplayName("one version per person: a second active record for the same contact is rejected with 409")
    void oneVersionPerContactReturnsConflict() throws Exception {
        JsonNode contact = createContactApi("张三", "zhangsan@example.com");
        int contactId = contact.get("id").asInt();
        int firstId = json(postJson("/api/emails/records", map(
                "contact_id", contactId, "subject", "S1", "body", "B1"))).get("id").asInt();
        int secondId = json(postJson("/api/emails/records", map(
                "contact_id", contactId, "subject", "S2", "body", "B2"))).get("id").asInt();

        assertEquals(200, postJson("/api/emails/records/" + firstId + "/mark-sent", null).getResponse().getStatus());

        MvcResult conflict = postJson("/api/emails/records/" + secondId + "/mark-sent", null);
        assertEquals(409, conflict.getResponse().getStatus(), text(conflict));
        assertTrue(json(conflict).get("detail").asText().contains("一人只应发送一个版本"));

        // PUT status to an active state is guarded by the same rule.
        MvcResult putConflict = putJson("/api/emails/records/" + secondId, map("status", "sent"));
        assertEquals(409, putConflict.getResponse().getStatus(), text(putConflict));

        // The second record stays draft; a different contact is unaffected.
        JsonNode second = json(getReq("/api/emails/records/" + secondId));
        assertEquals("draft", second.get("status").asText());
    }

    @Test
    @DisplayName("delivery and reply checkboxes update derived views (sent → delivered → interview)")
    void deliveryAndReplyTransitions() throws Exception {
        JsonNode contact = createContactApi("张三", "zhangsan@example.com");
        int id = json(postJson("/api/emails/records", map(
                "contact_id", contact.get("id").asInt(), "subject", "S", "body", "B"))).get("id").asInt();
        postJson("/api/emails/records/" + id + "/mark-sent", null);

        MvcResult delivered = patchJson("/api/emails/records/" + id + "/delivery", map("status", "delivered"));
        assertEquals(200, delivered.getResponse().getStatus(), text(delivered));
        JsonNode checked = json(delivered);
        // "sent" is the legacy delivered/reply-unknown state: checking the box
        // stamps delivery_checked_at and keeps the status (matches Python V6).
        assertEquals("sent", checked.get("status").asText());
        assertEquals("delivered", checked.get("delivery_view").asText());
        assertEquals("none", checked.get("reply_view").asText());
        assertFalse(checked.get("delivery_checked_at").asText().isEmpty());

        MvcResult interview = patchJson("/api/emails/records/" + id + "/reply", map("status", "interview"));
        assertEquals(200, interview.getResponse().getStatus(), text(interview));
        JsonNode body = json(interview);
        assertEquals("interview", body.get("status").asText());
        assertEquals("interview", body.get("reply_view").asText());
        assertEquals("delivered", body.get("delivery_view").asText());
        assertNotNull(body.get("reply_received_at").asText());
    }

    @Test
    @DisplayName("GET /api/emails/stats/summary exposes the expected counters and rates")
    void statsSummaryShape() throws Exception {
        JsonNode contact = createContactApi("张三", "zhangsan@example.com");
        int id = json(postJson("/api/emails/records", map(
                "contact_id", contact.get("id").asInt(), "subject", "S", "body", "B"))).get("id").asInt();
        postJson("/api/emails/records/" + id + "/mark-sent", null);
        patchJson("/api/emails/records/" + id + "/delivery", map("status", "delivered"));
        patchJson("/api/emails/records/" + id + "/reply", map("status", "replied"));
        putJson("/api/emails/records/" + id, map("feedback_score", 5));

        // One more draft so total > sent cohort.
        postJson("/api/emails/records", map(
                "contact_id", createContactApi("李四", "lisi@example.com").get("id").asInt(),
                "subject", "S2", "body", "B2"));

        MvcResult res = getReq("/api/emails/stats/summary");
        assertEquals(200, res.getResponse().getStatus(), text(res));
        JsonNode stats = json(res);
        assertEquals(2, stats.get("total").asInt());
        assertEquals(1, stats.get("by_status").get("draft").asInt());
        assertEquals(1, stats.get("by_status").get("replied").asInt());
        assertEquals(1, stats.get("by_delivery").get("delivered").asInt());
        assertEquals(1, stats.get("by_delivery").get("unchecked").asInt());
        assertEquals(0, stats.get("by_delivery").get("undelivered").asInt());
        assertEquals(1, stats.get("by_reply").get("replied").asInt());
        assertEquals(0, stats.get("ai_enhanced_count").asInt());
        assertEquals(0, stats.get("ai_enhancement_rate").asInt());
        assertEquals(1, stats.get("sent_ever").asInt());
        assertEquals(1, stats.get("replied_ever").asInt());
        assertEquals(100, stats.get("reply_rate").asInt());
        assertEquals(1, stats.get("positive_feedback_count").asInt());
        assertEquals(100, stats.get("success_rate").asInt());
    }
}
