package com.outreach.config;

import lombok.RequiredArgsConstructor;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

import jakarta.annotation.PostConstruct;
import java.nio.charset.StandardCharsets;
import java.sql.Connection;
import java.sql.DatabaseMetaData;
import java.sql.ResultSet;

/**
 * Applies db/schema.sql on first start (when the profile table is missing).
 * Existing databases are left untouched — schema changes are delivered as
 * db/migrations SQL files in the repo.
 */
@Component
@RequiredArgsConstructor
public class SchemaInitializer {
    private final JdbcTemplate jdbcTemplate;
    private final javax.sql.DataSource dataSource;

    @PostConstruct
    public void init() {
        try {
            if (tableExists("profile")) return;
            String sql = new String(new ClassPathResource("db/schema.sql").getInputStream().readAllBytes(), StandardCharsets.UTF_8);
            executeScript(sql);
        } catch (Exception e) {
            throw new IllegalStateException("Schema initialization failed: " + e.getMessage(), e);
        }
    }

    private boolean tableExists(String table) {
        try (Connection conn = dataSource.getConnection()) {
            DatabaseMetaData meta = conn.getMetaData();
            try (ResultSet rs = meta.getTables(conn.getCatalog(), null, table, new String[]{"TABLE"})) {
                return rs.next();
            }
        } catch (Exception e) {
            return false;
        }
    }

    private void executeScript(String sql) {
        StringBuilder current = new StringBuilder();
        boolean inQuote = false;
        boolean inLineComment = false;
        for (int i = 0; i < sql.length(); i++) {
            char c = sql.charAt(i);
            char next = i + 1 < sql.length() ? sql.charAt(i + 1) : '\0';
            if (inLineComment) {
                if (c == '\n') inLineComment = false;
                continue;
            }
            if (!inQuote && c == '-' && next == '-') {
                inLineComment = true;
                continue;
            }
            if (c == '\'') {
                inQuote = !inQuote;
            }
            if (c == ';' && !inQuote) {
                String stmt = current.toString().trim();
                if (!stmt.isEmpty()) jdbcTemplate.execute(stmt);
                current.setLength(0);
            } else {
                current.append(c);
            }
        }
        String tail = current.toString().trim();
        if (!tail.isEmpty()) jdbcTemplate.execute(tail);
    }
}
