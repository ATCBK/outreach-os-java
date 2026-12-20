package com.outreach.common;

import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.Map;

/** Fluent builder for LinkedHashMap JSON payloads (keeps Python key order). */
public final class Resp {
    private final Map<String, Object> map = new LinkedHashMap<>();

    public static Resp of() {
        return new Resp();
    }

    public static Resp of(String key, Object value) {
        return new Resp().put(key, value);
    }

    public Resp put(String key, Object value) {
        map.put(key, value);
        return this;
    }

    public Map<String, Object> map() {
        return map;
    }

    /** Format a LocalDateTime the way FastAPI does (or null). */
    public static String t(LocalDateTime dt) {
        return PyTime.format(dt);
    }
}
