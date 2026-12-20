package com.outreach.config;

import lombok.Data;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.List;

@Data
@Component
@ConfigurationProperties(prefix = "outreach")
public class OutreachProperties {
    private List<String> corsOrigins = new ArrayList<>();
    private long maxUploadSize = 10 * 1024 * 1024L;
    private String uploadDir = "./data/uploads";
    private String secretKey = "";
    private boolean enableWorker = true;
    private String candidateEmail = "";
    private String candidatePhone = "";
    private String maxUploadSizeEnv = "";
    private Smtp smtp = new Smtp();
    private Ai ai = new Ai();

    @Data
    public static class Smtp {
        private String sender = "";
        private String password = "";
        private String host = "smtp.qq.com";
        private int port = 465;
        private String security = "ssl";
        private String fromName = "";
    }

    @Data
    public static class Ai {
        private String apiKey = "";
        private String baseUrl = "";
        private String model = "";
        private String openaiApiKey = "";
        private String anthropicApiKey = "";
        private String defaultProvider = "openai";
        private String openaiModel = "gpt-4-turbo-preview";
        private String anthropicModel = "claude-3-sonnet-20240229";
        private int timeout = 30;
    }
}
