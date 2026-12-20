package com.outreach.common;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.datatype.jsr310.JavaTimeModule;
import com.fasterxml.jackson.datatype.jsr310.deser.LocalDateTimeDeserializer;
import com.fasterxml.jackson.datatype.jsr310.ser.LocalDateTimeSerializer;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Component
public class JsonUtil {
    private final ObjectMapper mapper;

    public JsonUtil() {
        this.mapper = new ObjectMapper();
        JavaTimeModule module = new JavaTimeModule();
        module.addSerializer(LocalDateTime.class, new LocalDateTimeSerializer(PyTime.FORMATTER));
        module.addDeserializer(LocalDateTime.class, new LocalDateTimeDeserializer(PyTime.PARSER));
        mapper.registerModule(module);
        mapper.findAndRegisterModules();
    }

    public ObjectMapper mapper() {
        return mapper;
    }

    public String toJson(Object value) {
        if (value == null) return null;
        try {
            return mapper.writeValueAsString(value);
        } catch (JsonProcessingException e) {
            throw new RuntimeException(e);
        }
    }

    public Object parse(String json) {
        if (json == null || json.isBlank()) return null;
        try {
            return mapper.readValue(json, Object.class);
        } catch (Exception e) {
            return null;
        }
    }

    public Map<String, Object> parseMap(String json) {
        if (json == null || json.isBlank()) return new LinkedHashMap<>();
        try {
            Map<String, Object> map = mapper.readValue(json, new TypeReference<LinkedHashMap<String, Object>>() {});
            return map == null ? new LinkedHashMap<>() : map;
        } catch (Exception e) {
            return new LinkedHashMap<>();
        }
    }

    public List<Object> parseList(String json) {
        if (json == null || json.isBlank()) return new ArrayList<>();
        try {
            List<Object> list = mapper.readValue(json, new TypeReference<ArrayList<Object>>() {});
            return list == null ? new ArrayList<>() : list;
        } catch (Exception e) {
            return new ArrayList<>();
        }
    }

    public List<Integer> parseIntList(String json) {
        List<Integer> out = new ArrayList<>();
        for (Object item : parseList(json)) {
            if (item instanceof Number n) out.add(n.intValue());
            else if (item instanceof String s && !s.isBlank()) {
                try { out.add(Integer.parseInt(s.trim())); } catch (NumberFormatException ignored) {}
            }
        }
        return out;
    }

    public List<String> parseStringList(String json) {
        List<String> out = new ArrayList<>();
        for (Object item : parseList(json)) {
            if (item != null) out.add(String.valueOf(item));
        }
        return out;
    }

    public <T> T convert(Object value, Class<T> type) {
        return mapper.convertValue(value, type);
    }
}
