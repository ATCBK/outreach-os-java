package com.outreach.security;

import com.outreach.common.JsonUtil;
import com.outreach.config.WebConfig;
import com.outreach.service.ApiTokenService;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Set;

/**
 * Port of main.py middleware:
 * 1. origin_guard — unsafe methods and GET /api/bootstrap reject foreign Origin.
 * 2. api_token_guard — unsafe /api requests require X-Api-Token.
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE + 10)
@RequiredArgsConstructor
public class GuardFilter extends OncePerRequestFilter {
    private static final Set<String> UNSAFE = Set.of("POST", "PUT", "PATCH", "DELETE");
    private static final Set<String> TOKEN_EXPOSING_PATHS = Set.of("/api/bootstrap");

    private final WebConfig webConfig;
    private final ApiTokenService tokenService;
    private final JsonUtil json;

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        String method = request.getMethod().toUpperCase();
        String path = request.getRequestURI();
        boolean unsafe = UNSAFE.contains(method);

        if (!"OPTIONS".equals(method)) {
            boolean guarded = unsafe || ("GET".equals(method) && TOKEN_EXPOSING_PATHS.contains(stripSlash(path)));
            if (guarded) {
                String origin = request.getHeader("Origin");
                if (origin != null && !origin.isEmpty() && !webConfig.allowedOrigins().contains(origin)) {
                    writeError(response, 403, "Origin not allowed");
                    return;
                }
            }
            if (unsafe && path.startsWith("/api/")) {
                String provided = request.getHeader(ApiTokenService.TOKEN_HEADER);
                if (!tokenService.verify(provided)) {
                    writeError(response, 401, "缺少或无效的 API Token");
                    return;
                }
            }
        }
        chain.doFilter(request, response);
    }

    private static String stripSlash(String path) {
        if (path != null && path.length() > 1 && path.endsWith("/")) return path.substring(0, path.length() - 1);
        return path;
    }

    private void writeError(HttpServletResponse response, int status, String detail) throws IOException {
        response.setStatus(status);
        response.setContentType("application/json; charset=utf-8");
        response.setCharacterEncoding("UTF-8");
        response.getOutputStream().write(json.toJson(java.util.Map.of("detail", detail)).getBytes(StandardCharsets.UTF_8));
    }
}
