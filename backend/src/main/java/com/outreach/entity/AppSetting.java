package com.outreach.entity;

import lombok.Data;

import java.time.LocalDateTime;

@Data
public class AppSetting {
    private Integer id;
    private String key;
    private String value;
    private LocalDateTime updatedAt;
}
