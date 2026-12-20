package com.outreach.web;

import com.outreach.common.ApiException;
import com.outreach.common.JsonUtil;
import com.outreach.common.PyTime;
import com.outreach.common.Resp;
import com.outreach.entity.Profile;
import com.outreach.mapper.ProfileMapper;
import com.outreach.service.SeedingService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/profile")
@RequiredArgsConstructor
public class ProfileController {
    private static final List<String> FIELDS = List.of(
            "full_name", "headline", "email", "phone", "school", "major",
            "graduation_year", "github_url", "portfolio_url", "signature");

    private final SeedingService seedingService;
    private final ProfileMapper profileMapper;
    private final JsonUtil json;

    @GetMapping("")
    public Map<String, Object> getProfile() {
        return seedingService.profilePayload(seedingService.ensureProfile());
    }

    @PutMapping("")
    public Map<String, Object> updateProfile(@RequestBody Map<String, Object> payload) {
        seedingService.ensureProfile();
        Map<String, Object> fields = new LinkedHashMap<>();
        for (String key : FIELDS) {
            if (payload.containsKey(key) && payload.get(key) != null) {
                fields.put(key, String.valueOf(payload.get(key)));
            }
        }
        fields.put("updated_at", LocalDateTime.now());
        profileMapper.updateSelective(1, fields);
        Profile profile = profileMapper.selectById(1);
        return seedingService.profilePayload(profile);
    }
}
