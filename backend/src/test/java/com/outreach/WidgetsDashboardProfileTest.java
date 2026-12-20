package com.outreach;

import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.MvcResult;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** Widgets catalog/CRUD/reorder, dashboard snapshot and profile partial update. */
class WidgetsDashboardProfileTest extends BaseIntegrationTest {

    // ------------------------------------------------------------------
    // Widgets
    // ------------------------------------------------------------------

    @Test
    @DisplayName("GET /api/widgets/catalog returns the 12-type catalog and seeded widgets match defaults")
    void widgetCatalogHasTwelveItems() throws Exception {
        MvcResult res = getReq("/api/widgets/catalog");
        assertEquals(200, res.getResponse().getStatus());
        JsonNode items = json(res).get("items");
        assertEquals(12, items.size());
        Set<String> types = new HashSet<>();
        for (JsonNode item : items) {
            types.add(item.get("type").asText());
            assertFalse(item.get("default_title").asText().isEmpty());
            assertTrue(item.get("default_span").asInt() > 0);
        }
        assertEquals(Set.of("pulse", "quick_actions", "followups", "recent_emails", "strategy_mix",
                "weekly_activity", "recent_contacts", "resume_vault", "note", "link", "goal", "countdown"), types);

        // Seeding created the 9 default widget instances in position order 0..8.
        JsonNode widgets = json(getReq("/api/widgets")).get("items");
        assertEquals(9, widgets.size());
        for (int i = 0; i < widgets.size(); i++) {
            assertEquals(i, widgets.get(i).get("position").asInt());
            assertTrue(widgets.get(i).get("visible").asBoolean());
        }
        assertEquals("pulse", widgets.get(0).get("widget_type").asText());
        assertEquals(12, widgets.get(0).get("span").asInt());
    }

    @Test
    @DisplayName("creating a widget with an unknown type returns 400; invalid span returns 422")
    void widgetCreateUnknownTypeRejected() throws Exception {
        MvcResult unknown = postJson("/api/widgets", map("widget_type", "does_not_exist"));
        assertEquals(400, unknown.getResponse().getStatus(), text(unknown));
        assertEquals("Unknown widget type: does_not_exist", json(unknown).get("detail").asText());

        MvcResult badSpan = postJson("/api/widgets", map("widget_type", "note", "span", 5));
        assertEquals(422, badSpan.getResponse().getStatus(), text(badSpan));

        // Valid creation appends at max(position)+1 and fills catalog defaults.
        MvcResult created = postJson("/api/widgets", map("widget_type", "note"));
        assertEquals(201, created.getResponse().getStatus(), text(created));
        JsonNode w = json(created);
        assertEquals("note", w.get("widget_type").asText());
        assertEquals("便签", w.get("title").asText());
        assertEquals(4, w.get("span").asInt());
        assertEquals(9, w.get("position").asInt());
        assertTrue(w.get("visible").asBoolean());
        assertTrue(w.get("config").isObject());

        MvcResult custom = postJson("/api/widgets", map(
                "widget_type", "goal", "title", "  本周目标  ", "span", 6, "config", map("text", "投 20 份")));
        assertEquals(201, custom.getResponse().getStatus(), text(custom));
        assertEquals("本周目标", json(custom).get("title").asText());
        assertEquals(6, json(custom).get("span").asInt());
        assertEquals("投 20 份", json(custom).get("config").get("text").asText());

        assertEquals(11, json(getReq("/api/widgets")).get("items").size());
    }

    @Test
    @DisplayName("widget update modifies only the provided fields; unknown id returns 404")
    void widgetUpdatePartial() throws Exception {
        int id = json(getReq("/api/widgets")).get("items").get(1).get("id").asInt();
        String originalType = json(getReq("/api/widgets")).get("items").get(1).get("widget_type").asText();

        MvcResult res = putJson("/api/widgets/" + id, map("title", "新标题", "visible", false, "span", 8));
        assertEquals(200, res.getResponse().getStatus(), text(res));
        JsonNode w = json(res);
        assertEquals("新标题", w.get("title").asText());
        assertFalse(w.get("visible").asBoolean());
        assertEquals(8, w.get("span").asInt());
        assertEquals(originalType, w.get("widget_type").asText());

        // Explicit nulls are ignored for title/span/visible.
        MvcResult nulls = putJson("/api/widgets/" + id, map("title", null, "span", null, "visible", null));
        assertEquals(200, nulls.getResponse().getStatus(), text(nulls));
        assertEquals("新标题", json(nulls).get("title").asText());
        assertEquals(8, json(nulls).get("span").asInt());

        assertEquals(422, putJson("/api/widgets/" + id, map("span", 7)).getResponse().getStatus());
        assertEquals(404, putJson("/api/widgets/999999", map("title", "x")).getResponse().getStatus());
        assertEquals(404, deleteReq("/api/widgets/999999").getResponse().getStatus());
    }

    @Test
    @DisplayName("PUT /api/widgets/reorder rejects any non-permutation with 422 and persists a full permutation")
    void widgetReorderValidation() throws Exception {
        JsonNode widgets = json(getReq("/api/widgets")).get("items");
        List<Integer> ids = new ArrayList<>();
        for (JsonNode w : widgets) ids.add(w.get("id").asInt());

        // Omission, duplicate, unknown id, empty list → 422.
        MvcResult omitted = putJson("/api/widgets/reorder", map("ids", ids.subList(0, ids.size() - 1)));
        assertEquals(422, omitted.getResponse().getStatus(), text(omitted));
        List<Integer> dup = new ArrayList<>(ids);
        dup.set(1, ids.get(0));
        assertEquals(422, putJson("/api/widgets/reorder", map("ids", dup)).getResponse().getStatus());
        List<Integer> withUnknown = new ArrayList<>(ids);
        withUnknown.set(0, 999999);
        assertEquals(422, putJson("/api/widgets/reorder", map("ids", withUnknown)).getResponse().getStatus());
        assertEquals(422, putJson("/api/widgets/reorder", map("ids", List.of())).getResponse().getStatus());

        // Order is unchanged after the rejected calls.
        JsonNode before = json(getReq("/api/widgets")).get("items");
        for (int i = 0; i < before.size(); i++) assertEquals(ids.get(i).intValue(), before.get(i).get("id").asInt());

        // Valid permutation: move the last widget to the front.
        List<Integer> reordered = new ArrayList<>();
        reordered.add(ids.get(ids.size() - 1));
        reordered.addAll(ids.subList(0, ids.size() - 1));
        MvcResult ok = putJson("/api/widgets/reorder", map("ids", reordered));
        assertEquals(200, ok.getResponse().getStatus(), text(ok));
        JsonNode after = json(ok).get("items");
        for (int i = 0; i < reordered.size(); i++) {
            assertEquals(reordered.get(i).intValue(), after.get(i).get("id").asInt());
            assertEquals(i, after.get(i).get("position").asInt());
        }
    }

    @Test
    @DisplayName("DELETE /api/widgets/{id} compacts the remaining positions to 0..n-1")
    void widgetDeleteCompactsPositions() throws Exception {
        JsonNode widgets = json(getReq("/api/widgets")).get("items");
        int removeId = widgets.get(2).get("id").asInt();
        int beforeCount = widgets.size();

        MvcResult del = deleteReq("/api/widgets/" + removeId);
        assertEquals(204, del.getResponse().getStatus());

        JsonNode after = json(getReq("/api/widgets")).get("items");
        assertEquals(beforeCount - 1, after.size());
        for (int i = 0; i < after.size(); i++) {
            assertEquals(i, after.get(i).get("position").asInt(), "position must be dense after delete");
            assertTrue(after.get(i).get("id").asInt() != removeId);
        }

        // A newly created widget lands at the end of the compacted list.
        JsonNode created = json(postJson("/api/widgets", map("widget_type", "link")));
        assertEquals(beforeCount - 1, created.get("position").asInt());
    }

    // ------------------------------------------------------------------
    // Dashboard
    // ------------------------------------------------------------------

    @Test
    @DisplayName("GET /api/dashboard/snapshot contains every required key and 7 days of weekly activity")
    void dashboardSnapshotShape() throws Exception {
        JsonNode snap = json(getReq("/api/dashboard/snapshot"));
        for (String key : List.of("stats", "recent_activity", "recent_emails", "followups",
                "strategy_mix", "weekly_activity", "recent_contacts", "resumes", "generated_at")) {
            assertTrue(snap.has(key), "missing snapshot key: " + key);
        }
        assertNotNull(snap.get("generated_at").asText());

        JsonNode stats = snap.get("stats");
        for (String key : List.of("resumes", "contacts", "emails_total", "drafts", "sent", "replied",
                "reply_rate", "followups_due", "companies", "templates")) {
            assertTrue(stats.has(key), "missing stats key: " + key);
        }
        assertEquals(0, stats.get("contacts").asInt());
        assertEquals(0, stats.get("emails_total").asInt());
        assertEquals(6, stats.get("templates").asInt());

        JsonNode weekly = snap.get("weekly_activity");
        assertEquals(7, weekly.size());
        LocalDate today = LocalDate.now();
        for (int i = 0; i < 7; i++) {
            JsonNode point = weekly.get(i);
            assertEquals(today.minusDays(6 - i).toString(), point.get("date").asText());
            assertTrue(point.has("label"));
            assertEquals(0, point.get("created").asInt());
            assertEquals(0, point.get("sent").asInt());
        }

        // strategy_mix always lists A–F plus unspecified.
        JsonNode mix = snap.get("strategy_mix");
        assertEquals(7, mix.size());
        List<String> codes = new ArrayList<>();
        for (JsonNode m : mix) codes.add(m.get("strategy").asText());
        assertEquals(List.of("A", "B", "C", "D", "E", "F", "unspecified"), codes);
    }

    @Test
    @DisplayName("dashboard snapshot reflects real records: recent emails, activity, followups due and stats")
    void dashboardSnapshotWithData() throws Exception {
        JsonNode contact = createContactApi(map("name", "张三", "email", "zs@example.com", "company", "Acme"));
        int contactId = contact.get("id").asInt();
        int recordId = json(postJson("/api/emails/records", map(
                "contact_id", contactId, "subject", "Hello Dashboard", "body", "Body"))).get("id").asInt();
        // Old sent record with no follow-up → counted as due (default delay 30 days).
        jdbcTemplate.update("UPDATE email_records SET status = 'sent', sent_at = ?, followed_up_at = NULL WHERE id = ?",
                java.time.LocalDateTime.now().minusDays(40), recordId);

        JsonNode snap = json(getReq("/api/dashboard/snapshot"));
        assertEquals(1, snap.get("stats").get("contacts").asInt());
        assertEquals(1, snap.get("stats").get("emails_total").asInt());
        assertEquals(1, snap.get("stats").get("sent").asInt());
        assertEquals(1, snap.get("stats").get("followups_due").asInt());
        assertEquals(1, snap.get("stats").get("companies").asInt());

        assertEquals(1, snap.get("recent_emails").size());
        JsonNode recent = snap.get("recent_emails").get(0);
        assertEquals(recordId, recent.get("id").asInt());
        assertEquals("张三", recent.get("contact_name").asText());
        assertEquals("sent", recent.get("status").asText());
        assertTrue(recent.get("follow_up_due").asBoolean());

        assertEquals(1, snap.get("followups").size());
        assertEquals(1, snap.get("recent_contacts").size());
        assertEquals("张三", snap.get("recent_contacts").get(0).get("name").asText());
        assertTrue(snap.get("recent_activity").size() > 0);

        // The sent event appears in today's weekly bucket.
        JsonNode todayPoint = snap.get("weekly_activity").get(6);
        assertEquals(LocalDate.now().toString(), todayPoint.get("date").asText());

        // Dashboard stats endpoint agrees with the snapshot stats.
        JsonNode stats = json(getReq("/api/dashboard/stats"));
        assertEquals(1, stats.get("emails_total").asInt());
        assertEquals(1, stats.get("followups_due").asInt());
    }

    // ------------------------------------------------------------------
    // Profile
    // ------------------------------------------------------------------

    @Test
    @DisplayName("PUT /api/profile partially updates fields and ignores explicit nulls")
    void profilePartialUpdateIgnoresNulls() throws Exception {
        JsonNode before = json(getReq("/api/profile"));
        assertEquals("滕昌保", before.get("full_name").asText());
        assertEquals("信阳学院", before.get("school").asText());
        assertEquals("2028", before.get("graduation_year").asText());
        assertEquals("https://github.com/ATCBK", before.get("github_url").asText());
        assertTrue(before.has("signature"));
        assertEquals(1, before.get("id").asInt());

        java.util.Map<String, Object> payload = new java.util.LinkedHashMap<>();
        payload.put("full_name", "新名字");
        payload.put("headline", null);
        payload.put("school", null);
        payload.put("email", "");
        payload.put("unknown_field", "ignored");

        MvcResult res = putJson("/api/profile", payload);
        assertEquals(200, res.getResponse().getStatus(), text(res));
        JsonNode after = json(res);
        assertEquals("新名字", after.get("full_name").asText());
        assertEquals("", after.get("email").asText());
        // Null fields keep their previous values.
        assertEquals("AI Agent 研发 · 2028届", after.get("headline").asText());
        assertEquals("信阳学院", after.get("school").asText());
        assertEquals("2028", after.get("graduation_year").asText());
        assertEquals("https://github.com/ATCBK", after.get("github_url").asText());
        assertFalse(after.has("unknown_field"));

        // Persisted across reads and used in email rendering.
        JsonNode refetched = json(getReq("/api/profile"));
        assertEquals("新名字", refetched.get("full_name").asText());
        JsonNode contact = createContactApi("王五", "wangwu@example.com");
        JsonNode generated = json(postJson("/api/emails/generate", map(
                "contact_id", contact.get("id").asInt(),
                "template_id", templateIdByStrategy("A"),
                "use_ai_enhancement", false)));
        assertTrue(generated.get("body").asText().contains("我是新名字"), generated.get("body").asText());
        assertFalse(generated.get("body").asText().contains("{{"), generated.get("body").asText());
    }
}
