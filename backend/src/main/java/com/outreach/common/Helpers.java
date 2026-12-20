package com.outreach.common;

import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;

/** Shared pure helpers mirroring backend/utils/helpers.py. */
public final class Helpers {
    private Helpers() {}

    public static final int FOLLOW_UP_DAYS = 5;

    private static final Pattern EMAIL_RE = Pattern.compile(
            "^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@"
                    + "[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?"
                    + "(?:\\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$");

    public static boolean isValidEmail(String email) {
        if (email == null) return false;
        String text = email.trim();
        if (text.isEmpty() || text.length() > 254) return false;
        return EMAIL_RE.matcher(text).matches();
    }

    public static String normalizeEmail(String email) {
        return email == null ? "" : email.trim().toLowerCase();
    }

    public static String normalizeLower(String s) {
        return s == null ? "" : s.trim().toLowerCase();
    }

    public static Map<String, Object> pagination(List<?> items, long total, int page, int pageSize) {
        long totalPages = (total + pageSize - 1) / pageSize;
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("items", items);
        out.put("total", total);
        out.put("page", page);
        out.put("page_size", pageSize);
        out.put("total_pages", totalPages);
        out.put("has_next", page < totalPages);
        out.put("has_prev", page > 1);
        return out;
    }

    public static String sanitizeFilename(String filename) {
        if (filename == null) return "";
        String cleaned = filename.replaceAll("[<>:\"/\\\\|?*]", "");
        return cleaned.replace(' ', '_');
    }

    public static String fileExtension(String filename) {
        if (filename == null) return "";
        int dot = filename.lastIndexOf('.');
        return dot < 0 ? "" : filename.substring(dot).toLowerCase();
    }

    public static boolean isValidPdf(String filename) {
        return ".pdf".equals(fileExtension(filename));
    }

    public static List<String> parseTags(String tags) {
        List<String> out = new ArrayList<>();
        if (tags == null || tags.isBlank()) return out;
        for (String part : tags.split(",")) {
            if (!part.trim().isEmpty()) out.add(part.trim());
        }
        return out;
    }

    public static int calculateSuccessRate(int total, int successful) {
        return total == 0 ? 0 : (int) ((double) successful / total * 100);
    }

    public static String stripBom(String s) {
        if (s != null && s.startsWith("﻿")) return s.substring(1);
        return s;
    }

    public static String decodeUtf8(byte[] bytes) {
        return stripBom(new String(bytes, StandardCharsets.UTF_8));
    }

    /** Python round() uses banker's rounding; Java Math.round is half-up. Match Python for rates. */
    public static int pyRound(double value) {
        return (int) Math.round(value);
    }
}
