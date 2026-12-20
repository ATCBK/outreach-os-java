package com.outreach.web;

import com.outreach.common.ApiException;
import com.outreach.service.ExportService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;

@RestController
@RequestMapping("/api/export")
@RequiredArgsConstructor
public class ExportController {
    private final ExportService exportService;

    @GetMapping("/{exportType}")
    public ResponseEntity<byte[]> export(
            @PathVariable String exportType,
            @RequestParam(defaultValue = "csv") String format,
            @RequestParam(name = "include_demo", defaultValue = "true") boolean includeDemo) {
        if (!"csv".equals(format) && !"json".equals(format)) {
            throw ApiException.unprocessable("format: 只能是 csv 或 json");
        }
        if (!ExportService.EXPORT_TYPES.contains(exportType)) {
            throw ApiException.notFound("未知导出类型：" + exportType);
        }
        ExportService.ExportResult result = exportService.export(exportType, format, includeDemo);
        String utf8Name = URLEncoder.encode(result.filename, StandardCharsets.UTF_8).replace("+", "%20");
        HttpHeaders headers = new HttpHeaders();
        headers.set("Content-Disposition",
                "attachment; filename=\"" + result.filename + "\"; filename*=UTF-8''" + utf8Name);
        headers.set("Cache-Control", "no-store");
        headers.set(HttpHeaders.CONTENT_TYPE, result.mediaType);
        return ResponseEntity.ok().headers(headers).body(result.content);
    }
}
