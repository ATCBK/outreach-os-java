package com.outreach;

import com.fasterxml.jackson.databind.JsonNode;
import com.outreach.entity.Contact;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.MvcResult;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** V6 §P6 + company library: contacts CRUD/duplicates/merge, company stats and rule-based analysis. */
class ContactsCompaniesTest extends BaseIntegrationTest {

    @Test
    @DisplayName("creating a contact lowercases and trims the email")
    void createContactNormalizesEmail() throws Exception {
        JsonNode created = createContactApi(map(
                "name", "张三", "email", "  ZhangSan@Example.COM  ", "company", "Acme", "category", "RECRUITER"));
        assertEquals("zhangsan@example.com", created.get("email").asText());
        assertEquals("recruiter", created.get("category").asText());
        assertTrue(created.get("id").asInt() > 0);

        // Looked up case-insensitively by the duplicate-email check.
        JsonNode fetched = json(getReq("/api/contacts/" + created.get("id").asInt()));
        assertEquals("zhangsan@example.com", fetched.get("email").asText());

        MvcResult list = getReq("/api/contacts");
        assertEquals(200, list.getResponse().getStatus());
        assertEquals(1, json(list).get("total").asInt());
    }

    @Test
    @DisplayName("duplicate email (any case) returns 400; invalid email returns 422")
    void duplicateEmailRejected() throws Exception {
        createContactApi("张三", "zhangsan@example.com");

        MvcResult dup = postJson("/api/contacts", map("name", "另一人", "email", "ZHANGSAN@example.com"));
        assertEquals(400, dup.getResponse().getStatus(), text(dup));
        assertEquals("Contact with this email already exists", json(dup).get("detail").asText());

        MvcResult invalid = postJson("/api/contacts", map("name", "无效", "email", "not-an-email"));
        assertEquals(422, invalid.getResponse().getStatus(), text(invalid));

        MvcResult noName = postJson("/api/contacts", map("email", "x@example.com"));
        assertEquals(422, noName.getResponse().getStatus(), text(noName));
    }

    @Test
    @DisplayName("contact list pagination returns the documented envelope and validates page/page_size")
    void contactPaginationValidation() throws Exception {
        createContactApi("A", "a@example.com");
        createContactApi("B", "b@example.com");
        createContactApi("C", "c@example.com");

        JsonNode page1 = json(getReq("/api/contacts?page=1&page_size=2"));
        assertEquals(3, page1.get("total").asInt());
        assertEquals(1, page1.get("page").asInt());
        assertEquals(2, page1.get("page_size").asInt());
        assertEquals(2, page1.get("total_pages").asInt());
        assertTrue(page1.get("has_next").asBoolean());
        assertFalse(page1.get("has_prev").asBoolean());
        assertEquals(2, page1.get("items").size());

        JsonNode page2 = json(getReq("/api/contacts?page=2&page_size=2"));
        assertEquals(1, page2.get("items").size());
        assertFalse(page2.get("has_next").asBoolean());
        assertTrue(page2.get("has_prev").asBoolean());

        assertEquals(422, getReq("/api/contacts?page=0").getResponse().getStatus());
        assertEquals(422, getReq("/api/contacts?page_size=0").getResponse().getStatus());
        assertEquals(422, getReq("/api/contacts?page_size=101").getResponse().getStatus());
        assertEquals(422, getReq("/api/contacts?page=abc").getResponse().getStatus());
    }

    @Test
    @DisplayName("GET /api/contacts/duplicates groups contacts that share an email (case-insensitive)")
    void duplicatesGroupsByEmail() throws Exception {
        // The API refuses to create duplicates, so insert the clashing row directly.
        Contact a = insertContactRow("Alice", "dup@example.com", "Acme", "general", 0);
        Contact b = insertContactRow("Alice Two", "DUP@example.com", "Acme", "recruiter", 0);
        insertContactRow("Bob", "other@example.com", "Globex", "general", 0);

        MvcResult res = getReq("/api/contacts/duplicates");
        assertEquals(200, res.getResponse().getStatus(), text(res));
        JsonNode body = json(res);
        assertTrue(body.has("by_email"));
        assertTrue(body.has("similar"));
        JsonNode groups = body.get("by_email");
        assertEquals(1, groups.size());
        JsonNode group = groups.get(0);
        assertEquals("dup@example.com", group.get("email").asText().toLowerCase());
        assertEquals(2, group.get("count").asInt());
        assertEquals(2, group.get("contacts").size());
        List<Integer> ids = List.of(group.get("contacts").get(0).get("id").asInt(),
                group.get("contacts").get(1).get("id").asInt());
        assertTrue(ids.containsAll(List.of(a.getId(), b.getId())));
    }

    @Test
    @DisplayName("POST /api/contacts/merge migrates email records, merges fields and removes the duplicate")
    void mergeContactsMovesRecords() throws Exception {
        JsonNode keep = createContactApi(map(
                "name", "Alice", "email", "dup@example.com", "company", "Acme",
                "notes", "first", "tags", "a,b", "category", "general"));
        int keepId = keep.get("id").asInt();
        Contact other = insertContactRow("Alice Cooper", "dup@example.com", null, "recruiter", 0);
        other.setNotes("second");
        other.setTags("b,c");
        other.setUpdatedAt(java.time.LocalDateTime.now());
        contactMapper.updateFields(other);
        int otherId = other.getId();

        int recordId = json(postJson("/api/emails/records", map(
                "contact_id", otherId, "subject", "S", "body", "B"))).get("id").asInt();

        MvcResult res = postJson("/api/contacts/merge", map("keep_id", keepId, "merge_ids", List.of(otherId)));
        assertEquals(200, res.getResponse().getStatus(), text(res));
        JsonNode body = json(res);
        assertEquals(keepId, body.get("contact_id").asInt());
        assertEquals(1, body.get("merged_ids").size());
        assertEquals(otherId, body.get("merged_ids").get(0).asInt());
        assertEquals(1, body.get("moved_records").asInt());

        JsonNode merged = body.get("contact");
        assertEquals("Alice Cooper", merged.get("name").asText()); // longer name wins
        assertEquals("Acme", merged.get("company").asText());      // non-empty kept
        assertEquals("recruiter", merged.get("category").asText()); // non-general wins
        assertEquals("first\n---\nsecond", merged.get("notes").asText());
        assertEquals(3, merged.get("tags").asText().split(",").length);

        // The duplicate row is gone; its email record now belongs to the kept contact.
        assertEquals(404, getReq("/api/contacts/" + otherId).getResponse().getStatus());
        JsonNode record = json(getReq("/api/emails/records/" + recordId));
        assertEquals(keepId, record.get("contact_id").asInt());
        JsonNode dupGroups = json(getReq("/api/contacts/duplicates")).get("by_email");
        assertEquals(0, dupGroups.size());
    }

    @Test
    @DisplayName("merge rejects mismatched emails and invalid payloads")
    void mergeRejectsMismatchedEmails() throws Exception {
        JsonNode a = createContactApi("Alice", "a@example.com");
        JsonNode b = createContactApi("Bob", "b@example.com");
        MvcResult mismatch = postJson("/api/contacts/merge", map(
                "keep_id", a.get("id").asInt(), "merge_ids", List.of(b.get("id").asInt())));
        assertEquals(400, mismatch.getResponse().getStatus(), text(mismatch));
        assertTrue(json(mismatch).get("detail").asText().contains("邮箱不一致"));

        MvcResult badKeep = postJson("/api/contacts/merge", map("keep_id", "x", "merge_ids", List.of(1)));
        assertEquals(400, badKeep.getResponse().getStatus(), text(badKeep));

        MvcResult empty = postJson("/api/contacts/merge", map("keep_id", a.get("id").asInt(), "merge_ids", List.of()));
        assertEquals(400, empty.getResponse().getStatus(), text(empty));
    }

    @Test
    @DisplayName("GET /api/contacts/stats/summary aggregates non-empty categories and top companies")
    void contactStatsSummary() throws Exception {
        createContactApi(map("name", "A", "email", "a@example.com", "company", "Acme", "category", "recruiter"));
        createContactApi(map("name", "B", "email", "b@example.com", "company", "Acme", "category", "recruiter"));
        createContactApi(map("name", "C", "email", "c@example.com", "company", "Globex", "category", "referral"));

        JsonNode stats = json(getReq("/api/contacts/stats/summary"));
        assertEquals(3, stats.get("total").asInt());
        assertEquals(2, stats.get("companies").asInt());
        assertEquals(2, stats.get("by_category").get("recruiter").asInt());
        assertEquals(1, stats.get("by_category").get("referral").asInt());
        JsonNode top = stats.get("top_companies");
        assertEquals("Acme", top.get(0).get("company").asText());
        assertEquals(2, top.get(0).get("count").asInt());
    }

    @Test
    @DisplayName("GET /api/companies/stats reports the seeded library: 228 total / 91 with email")
    void companyStatsOnSeedData() throws Exception {
        JsonNode stats = json(getReq("/api/companies/stats"));
        assertEquals(228, stats.get("total").asInt());
        assertEquals(91, stats.get("with_email").asInt());
        assertEquals(228, stats.get("uncategorized").asInt());
        assertTrue(stats.get("categories").isArray());
        assertTrue(stats.get("cities").isArray());
        assertTrue(stats.get("priorities").isArray());
        assertTrue(stats.get("cities").size() > 0);
        assertTrue(stats.get("priorities").size() > 0);
    }

    @Test
    @DisplayName("creating a company with an existing name (case-insensitive) returns 400")
    void createCompanyDuplicateNameRejected() throws Exception {
        JsonNode first = createCompanyApi("Acme AI", "hr@acme.ai");
        assertEquals("Acme AI", first.get("name").asText());
        assertEquals("manual", first.get("source").asText());
        assertFalse(first.get("is_demo").asBoolean());

        MvcResult dup = postJson("/api/companies", map("name", "acme ai"));
        assertEquals(400, dup.getResponse().getStatus(), text(dup));
        assertEquals("公司名称已存在", json(dup).get("detail").asText());

        // A name from the seeded library is also a duplicate.
        MvcResult seededDup = postJson("/api/companies", map("name", "Jina AI"));
        assertEquals(400, seededDup.getResponse().getStatus(), text(seededDup));

        MvcResult missingName = postJson("/api/companies", map("website", "https://x.ai"));
        assertEquals(422, missingName.getResponse().getStatus(), text(missingName));
    }

    @Test
    @DisplayName("POST /api/companies/{id}/analyze falls back to rules: match_level, reason, ai_used=false")
    void companyAnalyzeRuleFallback() throws Exception {
        int companyId = json(postJson("/api/companies", map(
                "name", "某智能体公司",
                "city", "北京",
                "description", "专注 AI Agent 与智能体应用研发",
                "priority", 1,
                "funding_stage", "A轮"))).get("id").asInt();

        MvcResult res = postJson("/api/companies/" + companyId + "/analyze", null);
        assertEquals(200, res.getResponse().getStatus(), text(res));
        JsonNode body = json(res);
        JsonNode analysis = body.get("analysis");
        assertEquals("高", analysis.get("match_level").asText());
        assertFalse(analysis.get("ai_used").asBoolean());
        assertTrue(analysis.get("reason").asText().contains("公司位于北京"), analysis.get("reason").asText());
        assertTrue(analysis.get("reason").asText().contains("与 AI Agent / 大模型应用方向匹配度较高"));
        assertTrue(analysis.get("highlights").isArray());
        assertTrue(analysis.get("highlights").size() >= 3);
        assertTrue(analysis.get("angle").asText().contains("融资"), analysis.get("angle").asText());
        assertEquals("AI Agent", analysis.get("category").asText());
        assertNotNull(analysis.get("analyzed_at").asText());

        // Analysis is persisted on the company and fills an empty category.
        JsonNode company = body.get("company");
        assertEquals("高", company.get("analysis").get("match_level").asText());
        assertEquals("AI Agent", company.get("category").asText());
        JsonNode fetched = json(getReq("/api/companies/" + companyId));
        assertEquals("高", fetched.get("analysis").get("match_level").asText());
    }

    @Test
    @DisplayName("analyze falls back to low match for an unrelated company without city/description")
    void companyAnalyzeLowMatch() throws Exception {
        int companyId = json(postJson("/api/companies", map("name", "传统贸易行"))).get("id").asInt();
        JsonNode analysis = json(postJson("/api/companies/" + companyId + "/analyze", null)).get("analysis");
        assertEquals("低", analysis.get("match_level").asText());
        assertEquals("其他", analysis.get("category").asText());
        assertFalse(analysis.get("ai_used").asBoolean());
        assertTrue(analysis.get("reason").asText().contains("建议结合岗位要求进一步判断匹配度"));
        assertEquals(404, postJson("/api/companies/999999/analyze", null).getResponse().getStatus());
    }
}
