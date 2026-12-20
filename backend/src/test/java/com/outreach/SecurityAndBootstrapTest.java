package com.outreach;

import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MvcResult;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

/** V6 §P1: bootstrap payload, Origin guard, API token guard, health endpoints. */
class SecurityAndBootstrapTest extends BaseIntegrationTest {

    @Test
    @DisplayName("GET /api/bootstrap returns api_token, schema_revision, features and resolved rules")
    void bootstrapReturnsTokenAndRules() throws Exception {
        MvcResult res = getReq("/api/bootstrap");
        assertEquals(200, res.getResponse().getStatus());
        JsonNode body = json(res);

        String apiToken = body.get("api_token").asText();
        assertTrue(apiToken.length() >= 32, "api_token should be a long opaque token");
        assertFalse(body.get("schema_revision").asText().isEmpty());
        assertNotNull(body.get("features"));
        assertTrue(body.get("features").get("automation_rules").asBoolean());
        assertTrue(body.get("features").get("export").asBoolean());

        JsonNode rules = body.get("rules");
        assertEquals(4, rules.size());
        assertEquals("09:00", rules.get("send_window").get("start").asText());
        assertEquals("18:00", rules.get("send_window").get("end").asText());
        assertEquals(20, rules.get("daily_limit").get("daily_limit").asInt());
        assertEquals(30, rules.get("follow_up").get("delay_days").asInt());
        assertEquals(0.05, rules.get("significance").get("alpha").asDouble(), 1e-9);
        assertTrue(rules.get("send_window").get("enabled").asBoolean());
    }

    @Test
    @DisplayName("bootstrap token is stable across calls and stored in app_settings")
    void bootstrapTokenIsStable() throws Exception {
        String first = json(getReq("/api/bootstrap")).get("api_token").asText();
        String second = json(getReq("/api/bootstrap")).get("api_token").asText();
        assertEquals(first, second);
        assertEquals(first, apiTokenService.getOrCreateToken());
    }

    @Test
    @DisplayName("POST /api/contacts without X-Api-Token is rejected with 401")
    void unsafeRequestWithoutTokenIsRejected() throws Exception {
        MvcResult res = mockMvc.perform(post("/api/contacts")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\"X\",\"email\":\"x@a.com\"}")).andReturn();
        assertEquals(401, res.getResponse().getStatus());
        assertNotNull(json(res).get("detail"));
    }

    @Test
    @DisplayName("POST with an invalid X-Api-Token is rejected with 401")
    void unsafeRequestWithWrongTokenIsRejected() throws Exception {
        MvcResult res = mockMvc.perform(post("/api/contacts")
                .header("X-Api-Token", "not-the-token")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\"X\",\"email\":\"x@a.com\"}")).andReturn();
        assertEquals(401, res.getResponse().getStatus());
    }

    @Test
    @DisplayName("POST with a foreign Origin is rejected with 403")
    void unsafeRequestWithForeignOriginIsRejected() throws Exception {
        MvcResult res = mockMvc.perform(post("/api/contacts")
                .header("X-Api-Token", token)
                .header("Origin", "https://evil.example")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\"X\",\"email\":\"x@a.com\"}")).andReturn();
        assertEquals(403, res.getResponse().getStatus());
        assertEquals("Origin not allowed", json(res).get("detail").asText());
    }

    @Test
    @DisplayName("GET /api/bootstrap rejects a foreign Origin")
    void bootstrapRejectsForeignOrigin() throws Exception {
        MvcResult res = mockMvc.perform(get("/api/bootstrap").header("Origin", "https://evil.example")).andReturn();
        assertEquals(403, res.getResponse().getStatus());
    }

    @Test
    @DisplayName("GET /api/bootstrap allows the local frontend Origin and missing Origin")
    void bootstrapAllowsLocalOrigin() throws Exception {
        MvcResult allowed = mockMvc.perform(get("/api/bootstrap").header("Origin", "http://127.0.0.1:3000")).andReturn();
        assertEquals(200, allowed.getResponse().getStatus());
        assertFalse(json(allowed).get("api_token").asText().isEmpty());

        MvcResult noOrigin = getReq("/api/bootstrap");
        assertEquals(200, noOrigin.getResponse().getStatus());
    }

    @Test
    @DisplayName("write with valid token and allowed Origin succeeds")
    void writeWithTokenAndAllowedOriginSucceeds() throws Exception {
        MvcResult res = mockMvc.perform(post("/api/contacts")
                .header("X-Api-Token", token)
                .header("Origin", "http://127.0.0.1:3000")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\"张三\",\"email\":\"zhang@example.com\"}")).andReturn();
        assertEquals(201, res.getResponse().getStatus(), text(res));
        assertEquals("zhang@example.com", json(res).get("email").asText());
    }

    @Test
    @DisplayName("GET endpoints do not require a token")
    void getRequestsDoNotRequireToken() throws Exception {
        MvcResult res = getReq("/api/contacts");
        assertEquals(200, res.getResponse().getStatus());
        assertTrue(json(res).has("items"));
    }

    @Test
    @DisplayName("GET /health reports healthy and connected")
    void healthEndpoint() throws Exception {
        MvcResult res = getReq("/health");
        assertEquals(200, res.getResponse().getStatus());
        JsonNode body = json(res);
        assertEquals("healthy", body.get("status").asText());
        assertEquals("connected", body.get("database").asText());
    }
}
