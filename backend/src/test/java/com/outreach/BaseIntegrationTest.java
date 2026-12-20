package com.outreach;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.outreach.entity.Contact;
import com.outreach.entity.EmailRecord;
import com.outreach.mapper.ContactMapper;
import com.outreach.mapper.EmailRecordMapper;
import com.outreach.mapper.EmailTemplateMapper;
import com.outreach.service.ApiTokenService;
import com.outreach.service.AutomationRulesService;
import com.outreach.service.SeedingService;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.ConnectionCallback;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import java.nio.charset.StandardCharsets;
import java.sql.Statement;
import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

/**
 * Shared harness for the JUnit integration tests:
 * - real MySQL test database (`outreach_os_junit`, profile "test")
 * - every table is wiped and re-seeded before each test (idempotent reruns)
 * - MockMvc drives the full Spring context including GuardFilter
 * - write requests carry the API token issued by GET /api/bootstrap
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
public abstract class BaseIntegrationTest {
    private static final List<String> TABLES = List.of(
            "email_records", "campaigns", "automation_rules", "contacts", "companies",
            "email_templates", "resumes", "widgets", "profile", "app_settings");

    @Autowired protected MockMvc mockMvc;
    @Autowired protected JdbcTemplate jdbcTemplate;
    @Autowired protected ObjectMapper objectMapper;
    @Autowired protected SeedingService seedingService;
    @Autowired protected AutomationRulesService rulesService;
    @Autowired protected ApiTokenService apiTokenService;
    @Autowired protected ContactMapper contactMapper;
    @Autowired protected EmailRecordMapper recordMapper;
    @Autowired protected EmailTemplateMapper templateMapper;

    protected String token;

    @BeforeEach
    void resetDatabaseAndSeed() throws Exception {
        jdbcTemplate.execute((ConnectionCallback<Void>) conn -> {
            try (Statement st = conn.createStatement()) {
                st.execute("SET FOREIGN_KEY_CHECKS = 0");
                try {
                    // TRUNCATE (not DELETE) so AUTO_INCREMENT restarts at 1 and the
                    // profile row seeded by SeedingService is always id=1.
                    for (String table : TABLES) st.execute("TRUNCATE TABLE " + table);
                } finally {
                    st.execute("SET FOREIGN_KEY_CHECKS = 1");
                }
            }
            return null;
        });
        apiTokenService.clearCache();
        rulesService.invalidate();
        seedingService.seedDefaults();
        rulesService.seedDefaults();
        MvcResult res = mockMvc.perform(get("/api/bootstrap")).andReturn();
        assertEquals(200, res.getResponse().getStatus(), "bootstrap failed: " + text(res));
        token = json(res).get("api_token").asText();
    }

    // ------------------------------------------------------------------
    // HTTP helpers
    // ------------------------------------------------------------------

    protected String text(MvcResult res) throws Exception {
        return res.getResponse().getContentAsString(StandardCharsets.UTF_8);
    }

    protected JsonNode json(MvcResult res) throws Exception {
        String body = text(res);
        return body.isEmpty() ? objectMapper.nullNode() : objectMapper.readTree(body);
    }

    protected MvcResult getReq(String url) throws Exception {
        return mockMvc.perform(get(url)).andReturn();
    }

    protected MvcResult postJson(String url, Object body) throws Exception {
        return mockMvc.perform(jsonBody(post(url).header("X-Api-Token", token), body)).andReturn();
    }

    protected MvcResult putJson(String url, Object body) throws Exception {
        return mockMvc.perform(jsonBody(put(url).header("X-Api-Token", token), body)).andReturn();
    }

    protected MvcResult patchJson(String url, Object body) throws Exception {
        return mockMvc.perform(jsonBody(patch(url).header("X-Api-Token", token), body)).andReturn();
    }

    protected MvcResult deleteReq(String url) throws Exception {
        return mockMvc.perform(delete(url).header("X-Api-Token", token)).andReturn();
    }

    private MockHttpServletRequestBuilder jsonBody(MockHttpServletRequestBuilder builder, Object body) throws Exception {
        builder.contentType(MediaType.APPLICATION_JSON);
        builder.characterEncoding("UTF-8");
        if (body != null) builder.content(objectMapper.writeValueAsBytes(body));
        return builder;
    }

    protected static Map<String, Object> map(Object... keyValues) {
        Map<String, Object> m = new LinkedHashMap<>();
        for (int i = 0; i + 1 < keyValues.length; i += 2) {
            m.put(String.valueOf(keyValues[i]), keyValues[i + 1]);
        }
        return m;
    }

    // ------------------------------------------------------------------
    // API seeding helpers
    // ------------------------------------------------------------------

    protected JsonNode createContactApi(String name, String email) throws Exception {
        return createContactApi(map("name", name, "email", email));
    }

    protected JsonNode createContactApi(Map<String, Object> payload) throws Exception {
        MvcResult res = postJson("/api/contacts", payload);
        assertEquals(201, res.getResponse().getStatus(), text(res));
        return json(res);
    }

    protected JsonNode createCompanyApi(String name, String email) throws Exception {
        Map<String, Object> payload = map("name", name);
        if (email != null) payload.put("email", email);
        MvcResult res = postJson("/api/companies", payload);
        assertEquals(201, res.getResponse().getStatus(), text(res));
        return json(res);
    }

    protected int templateIdByStrategy(String strategy) throws Exception {
        MvcResult res = getReq("/api/templates?strategy_type=" + strategy);
        assertEquals(200, res.getResponse().getStatus(), text(res));
        for (JsonNode t : json(res)) {
            if (strategy.equals(t.path("strategy_type").asText())) return t.get("id").asInt();
        }
        throw new IllegalStateException("No seeded template for strategy " + strategy);
    }

    // ------------------------------------------------------------------
    // Direct row helpers (for states the API refuses to create)
    // ------------------------------------------------------------------

    protected Contact insertContactRow(String name, String email, String company, String category, int isDemo) {
        LocalDateTime now = LocalDateTime.now();
        Contact c = new Contact();
        c.setName(name);
        c.setEmail(email);
        c.setCompany(company);
        c.setCategory(category == null ? "general" : category);
        c.setIsDemo(isDemo);
        c.setCreatedAt(now);
        c.setUpdatedAt(now);
        contactMapper.insert(c);
        return c;
    }

    protected EmailRecord insertRecordRow(int contactId, Integer templateId, Integer campaignId,
                                          String status, LocalDateTime sentAt, int isFollowUp,
                                          Integer parentId, int isDemo) {
        LocalDateTime now = LocalDateTime.now();
        EmailRecord r = new EmailRecord();
        r.setContactId(contactId);
        r.setTemplateId(templateId);
        r.setCampaignId(campaignId);
        r.setSubject("Hi");
        r.setBody("Body");
        r.setStatus(status);
        r.setAiEnhanced(0);
        r.setIsFollowUp(isFollowUp);
        r.setParentRecordId(parentId);
        r.setIsDemo(isDemo);
        r.setSentAt(sentAt);
        r.setCreatedAt(now);
        r.setUpdatedAt(now);
        recordMapper.insert(r);
        return r;
    }

    protected EmailRecord insertRecordRow(int contactId, Integer templateId, Integer campaignId, String status) {
        return insertRecordRow(contactId, templateId, campaignId, status, null, 0, null, 0);
    }
}
