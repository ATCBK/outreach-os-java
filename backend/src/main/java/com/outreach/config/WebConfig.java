package com.outreach.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

import java.util.ArrayList;
import java.util.List;

@Configuration
public class WebConfig implements WebMvcConfigurer {
    private final OutreachProperties props;
    private final int serverPort;

    public WebConfig(OutreachProperties props, @Value("${server.port:8001}") int serverPort) {
        this.props = props;
        this.serverPort = serverPort;
    }

    public List<String> allowedOrigins() {
        List<String> origins = new ArrayList<>(props.getCorsOrigins());
        for (String origin : List.of("http://127.0.0.1:" + serverPort, "http://localhost:" + serverPort)) {
            if (!origins.contains(origin)) origins.add(origin);
        }
        return origins;
    }

    @Override
    public void addCorsMappings(CorsRegistry registry) {
        registry.addMapping("/**")
                .allowedOrigins(allowedOrigins().toArray(new String[0]))
                .allowedMethods("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS", "HEAD")
                .allowedHeaders("*")
                .allowCredentials(true)
                .maxAge(3600);
    }
}
