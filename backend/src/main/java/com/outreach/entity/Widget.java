package com.outreach.entity;

import lombok.Data;

import java.time.LocalDateTime;

@Data
public class Widget {
    private Integer id;
    private String widgetType;
    private String title;
    private String subtitle;
    private String config;
    private Integer position;
    private Integer span;
    private Integer visible;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
}
