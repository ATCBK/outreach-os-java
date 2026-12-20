package com.outreach;

import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MvcResult;

import java.nio.charset.StandardCharsets;
import java.util.HashSet;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** V6 §P8/P9: CSV/JSON export and idempotent demo data seed / cleanup. */
class ExportAndDemoTest extends BaseIntegrationTest {

    // ------------------------------------------------------------------
    // Export
    // ------------------------------------------------------------------

    @Test
    @DisplayName("GET /api/export/contacts?format=csv returns text/csv with UTF-8 BOM and Chinese headers")
    void exportContactsCsvHasBomAndChineseHeaders() throws Exception {
        createContactApi(map("name", "张三", "email", "zs@example.com", "company", "Acme", "category", "recruiter"));

        MvcResult res = getReq("/api/export/contacts?format=csv");
        assertEquals(200, res.getResponse().getStatus());
        assertTrue(res.getResponse().getContentType().startsWith("text/csv"), res.getResponse().getContentType());
        String disposition = res.getResponse().getHeader("Content-Disposition");
        assertNotNull(disposition);
        assertTrue(disposition.contains("attachment"), disposition);

        byte[] raw = res.getResponse().getContentAsByteArray();
        assertTrue(raw.length > 3);
        assertEquals((byte) 0xEF, raw[0]);
        assertEquals((byte) 0xBB, raw[1]);
        assertEquals((byte) 0xBF, raw[2]);

        String body = new String(raw, 3, raw.length - 3, StandardCharsets.UTF_8);
        String[] lines = body.split("\r\n");
        assertEquals("ID,姓名,职位,邮箱,电话,公司,公司官网,LinkedIn,分类,标签,备注,最近联系,创建时间", lines[0]);
        assertTrue(lines[1].contains("张三"), lines[1]);
        assertTrue(lines[1].contains("zs@example.com"), lines[1]);
        assertTrue(lines[1].contains("recruiter"), lines[1]);
    }

    @Test
    @DisplayName("GET /api/export/emails?format=csv starts with the documented email header row")
    void exportEmailsCsvHeader() throws Exception {
        JsonNode contact = createContactApi(map("name", "张三", "email", "zs@example.com", "company", "Acme"));
        postJson("/api/emails/records", map(
                "contact_id", contact.get("id").asInt(), "subject", "主题,带逗号", "body", "第一行\n第二行"));

        MvcResult res = getReq("/api/export/emails?format=csv");
        assertEquals(200, res.getResponse().getStatus());
        byte[] raw = res.getResponse().getContentAsByteArray();
        assertEquals((byte) 0xEF, raw[0]);
        assertEquals((byte) 0xBB, raw[1]);
        assertEquals((byte) 0xBF, raw[2]);
        String body = new String(raw, 3, raw.length - 3, StandardCharsets.UTF_8);
        String header = body.split("\r\n")[0];
        assertTrue(header.startsWith("ID,联系人,邮箱,公司,主题,正文,模板,模板类型,送达状态,回复状态"), header);
        // Comma and newline are quoted per RFC 4180.
        assertTrue(body.contains("\"主题,带逗号\""), body);
        assertTrue(body.contains("\"第一行\n第二行\""), body);
    }

    @Test
    @DisplayName("GET /api/export/emails?format=json returns a valid JSON array with the fixed keys")
    void exportEmailsJsonIsValidArray() throws Exception {
        JsonNode contact = createContactApi(map("name", "张三", "email", "zs@example.com", "company", "Acme"));
        int templateId = templateIdByStrategy("A");
        postJson("/api/emails/records", map(
                "contact_id", contact.get("id").asInt(), "template_id", templateId,
                "subject", "Hello", "body", "Body"));
        postJson("/api/emails/records", map(
                "contact_id", createContactApi("李四", "ls@example.com").get("id").asInt(),
                "subject", "Hello2", "body", "Body2"));

        MvcResult res = getReq("/api/export/emails?format=json");
        assertEquals(200, res.getResponse().getStatus());
        assertTrue(res.getResponse().getContentType().startsWith("application/json"), res.getResponse().getContentType());
        JsonNode arr = json(res);
        assertTrue(arr.isArray());
        assertEquals(2, arr.size());
        Set<String> keys = new HashSet<>();
        arr.get(0).fieldNames().forEachRemaining(keys::add);
        assertEquals(Set.of("id", "contact_name", "contact_email", "contact_company", "subject", "body",
                "template_name", "template_type", "delivery", "reply", "status", "sent_at",
                "reply_received_at", "followed_up_at", "is_follow_up", "send_error", "created_at"), keys);
        for (JsonNode row : arr) {
            assertEquals("draft", row.get("status").asText());
            assertEquals("unchecked", row.get("delivery").asText());
            assertEquals("none", row.get("reply").asText());
        }
    }

    @Test
    @DisplayName("export validates type and format; include_demo=false excludes demo rows")
    void exportValidationAndDemoFilter() throws Exception {
        assertEquals(404, getReq("/api/export/nope").getResponse().getStatus());
        assertEquals(422, getReq("/api/export/emails?format=xml").getResponse().getStatus());

        postJson("/api/dev/seed-demo", null);
        createContactApi("真实联系人", "real@example.com");

        // Default include_demo is true in this backend: demo contacts are exported too.
        JsonNode withDemo = json(getReq("/api/export/contacts?format=json"));
        assertEquals(7, withDemo.size());

        JsonNode withoutDemo = json(getReq("/api/export/contacts?format=json&include_demo=false"));
        assertEquals(1, withoutDemo.size());
        assertEquals("真实联系人", withoutDemo.get(0).get("name").asText());

        JsonNode emailsWithoutDemo = json(getReq("/api/export/emails?format=json&include_demo=false"));
        assertEquals(0, emailsWithoutDemo.size());

        assertEquals(200, getReq("/api/export/companies?format=json").getResponse().getStatus());
        assertEquals(200, getReq("/api/export/resumes?format=csv").getResponse().getStatus());
    }

    // ------------------------------------------------------------------
    // Demo data
    // ------------------------------------------------------------------

    @Test
    @DisplayName("POST /api/dev/seed-demo creates 6 contacts / 2 resumes / 5 emails and is idempotent")
    void seedDemoCreatesCountsAndIsIdempotent() throws Exception {
        MvcResult first = postJson("/api/dev/seed-demo", null);
        assertEquals(200, first.getResponse().getStatus(), text(first));
        JsonNode body = json(first);
        assertEquals("演示数据已写入", body.get("message").asText());
        assertEquals(6, body.get("counts").get("contacts").asInt());
        assertEquals(2, body.get("counts").get("resumes").asInt());
        assertEquals(5, body.get("counts").get("emails").asInt());

        MvcResult second = postJson("/api/dev/seed-demo", null);
        assertEquals(200, second.getResponse().getStatus(), text(second));
        JsonNode again = json(second);
        assertEquals("演示数据已存在", again.get("message").asText());
        assertEquals(0, again.get("counts").get("contacts").asInt());
        assertEquals(0, again.get("counts").get("resumes").asInt());
        assertEquals(0, again.get("counts").get("emails").asInt());

        assertEquals(6, jdbcTemplate.queryForObject("SELECT COUNT(*) FROM contacts WHERE is_demo = 1", Integer.class));
        assertEquals(2, jdbcTemplate.queryForObject("SELECT COUNT(*) FROM resumes WHERE is_demo = 1", Integer.class));
        assertEquals(5, jdbcTemplate.queryForObject("SELECT COUNT(*) FROM email_records WHERE is_demo = 1", Integer.class));

        // Demo email statuses and sent/reply timestamps match the seed spec.
        JsonNode records = json(getReq("/api/emails/records"));
        assertEquals(5, records.get("total").asInt());
        Set<String> statuses = new HashSet<>();
        for (JsonNode item : records.get("items")) {
            statuses.add(item.get("status").asText());
            assertTrue(item.get("is_demo").asBoolean());
        }
        assertEquals(Set.of("draft", "generated", "sent", "replied"), statuses);
    }

    @Test
    @DisplayName("DELETE /api/dev/demo-data removes only demo-marked rows and leaves real data intact")
    void deleteDemoRemovesOnlyDemoRows() throws Exception {
        postJson("/api/dev/seed-demo", null);
        JsonNode realContact = createContactApi(map("name", "真实联系人", "email", "real@example.com"));
        int realRecordId = json(postJson("/api/emails/records", map(
                "contact_id", realContact.get("id").asInt(), "subject", "Real", "body", "Real body"))).get("id").asInt();
        int realCompanyId = createCompanyApi("Real Co", "hr@real.co").get("id").asInt();

        MvcResult res = deleteReq("/api/dev/demo-data");
        assertEquals(200, res.getResponse().getStatus(), text(res));
        JsonNode body = json(res);
        assertEquals("演示数据已删除", body.get("message").asText());
        assertEquals(6, body.get("deleted").get("contacts").asInt());
        assertEquals(5, body.get("deleted").get("emails").asInt());
        assertEquals(2, body.get("deleted").get("resumes").asInt());

        assertEquals(0, jdbcTemplate.queryForObject("SELECT COUNT(*) FROM contacts WHERE is_demo = 1", Integer.class));
        assertEquals(0, jdbcTemplate.queryForObject("SELECT COUNT(*) FROM resumes WHERE is_demo = 1", Integer.class));
        assertEquals(0, jdbcTemplate.queryForObject("SELECT COUNT(*) FROM email_records WHERE is_demo = 1", Integer.class));

        // Real rows survive, including the real email record that was not a demo row.
        JsonNode contacts = json(getReq("/api/contacts?include_demo=false"));
        assertEquals(1, contacts.get("total").asInt());
        assertEquals("real@example.com", contacts.get("items").get(0).get("email").asText());
        JsonNode record = json(getReq("/api/emails/records/" + realRecordId));
        assertEquals("Real", record.get("subject").asText());
        assertEquals(200, getReq("/api/companies/" + realCompanyId).getResponse().getStatus());

        // A second delete is a no-op.
        JsonNode again = json(deleteReq("/api/dev/demo-data"));
        assertEquals(0, again.get("deleted").get("contacts").asInt());
        assertEquals(0, again.get("deleted").get("emails").asInt());
        assertEquals(0, again.get("deleted").get("resumes").asInt());
    }

    @Test
    @DisplayName("demo rows are visible in list endpoints by default (include_demo defaults to true) and hidden when false")
    void demoRowsVisibleByDefault() throws Exception {
        postJson("/api/dev/seed-demo", null);
        createContactApi("真实联系人", "real@example.com");

        JsonNode contactsDefault = json(getReq("/api/contacts"));
        assertEquals(7, contactsDefault.get("total").asInt());
        JsonNode contactsNoDemo = json(getReq("/api/contacts?include_demo=false"));
        assertEquals(1, contactsNoDemo.get("total").asInt());
        assertEquals("真实联系人", contactsNoDemo.get("items").get(0).get("name").asText());

        assertEquals(5, json(getReq("/api/emails/records")).get("total").asInt());
        assertEquals(0, json(getReq("/api/emails/records?include_demo=false")).get("total").asInt());

        assertEquals(2, json(getReq("/api/resumes")).size());
        assertEquals(0, json(getReq("/api/resumes?include_demo=false")).size());

        // Companies seeded from the library are not demo rows.
        assertEquals(228, json(getReq("/api/companies?include_demo=false")).get("total").asInt());
        assertEquals(228, json(getReq("/api/companies")).get("total").asInt());
    }

    @Test
    @DisplayName("demo seed renders bodies with profile placeholders resolved")
    void demoEmailsAreRendered() throws Exception {
        postJson("/api/dev/seed-demo", null);
        JsonNode records = json(getReq("/api/emails/records"));
        boolean sawRenderedName = false;
        for (JsonNode item : records.get("items")) {
            String body = item.get("body").asText();
            assertFalse(body.contains("{{"), body);
            if (body.contains("滕昌保")) sawRenderedName = true;
            assertTrue(body.length() > 0);
        }
        assertTrue(sawRenderedName, "demo bodies should include the profile name");
    }
}
