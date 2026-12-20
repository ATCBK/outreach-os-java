package com.outreach.service;

import com.outreach.entity.AppSetting;
import com.outreach.mapper.AppSettingMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.Base64;

/** Port of services/api_token.py: one local API token stored in app_settings. */
@Service
@RequiredArgsConstructor
public class ApiTokenService {
    public static final String TOKEN_KEY = "api_token";
    public static final String TOKEN_HEADER = "X-Api-Token";

    private final AppSettingMapper mapper;
    private final SecureRandom random = new SecureRandom();
    private volatile String cached;

    public synchronized String getOrCreateToken() {
        if (cached != null && !cached.isEmpty()) return cached;
        AppSetting row = mapper.selectByKey(TOKEN_KEY);
        if (row == null || row.getValue() == null || row.getValue().length() < 32) {
            byte[] bytes = new byte[32];
            random.nextBytes(bytes);
            String token = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
            LocalDateTime now = LocalDateTime.now();
            if (row == null) {
                AppSetting fresh = new AppSetting();
                fresh.setKey(TOKEN_KEY);
                fresh.setValue(token);
                fresh.setUpdatedAt(now);
                mapper.insert(fresh);
            } else {
                mapper.updateValue(TOKEN_KEY, token, now);
            }
            cached = token;
            return token;
        }
        cached = row.getValue();
        return cached;
    }

    public boolean verify(String provided) {
        String expected = getOrCreateToken();
        if (provided == null || provided.isEmpty()) return false;
        return constantTimeEquals(provided, expected);
    }

    public void clearCache() {
        cached = null;
    }

    private static boolean constantTimeEquals(String a, String b) {
        if (a.length() != b.length()) return false;
        int result = 0;
        for (int i = 0; i < a.length(); i++) result |= a.charAt(i) ^ b.charAt(i);
        return result == 0;
    }
}
