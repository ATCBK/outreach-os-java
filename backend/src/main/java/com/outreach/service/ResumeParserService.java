package com.outreach.service;

import lombok.RequiredArgsConstructor;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.text.PDFTextStripper;
import org.springframework.stereotype.Service;

import java.io.File;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Port of services/resume_parser.py: PDF text extraction + heuristic extraction. */
@Service
@RequiredArgsConstructor
public class ResumeParserService {
    private static final Pattern EMAIL_PATTERN = Pattern.compile(
            "\\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Z|a-z]{2,}\\b");
    private static final Pattern NAME_EXCLUDE = Pattern.compile("@|http|www");
    private static final List<Pattern> PHONE_PATTERNS = List.of(
            Pattern.compile("\\+?1?\\s*\\(?[0-9]{3}\\)?[\\s.-]?[0-9]{3}[\\s.-]?[0-9]{4}"),
            Pattern.compile("\\+?[0-9]{1,3}[\\s.-]?[0-9]{3,4}[\\s.-]?[0-9]{3,4}[\\s.-]?[0-9]{3,4}"));
    private static final List<String> COMMON_SKILLS = List.of(
            "Python", "Java", "JavaScript", "TypeScript", "React", "Vue", "Angular",
            "Node.js", "Django", "Flask", "FastAPI", "Spring Boot",
            "SQL", "PostgreSQL", "MySQL", "MongoDB", "Redis",
            "AWS", "Azure", "GCP", "Docker", "Kubernetes",
            "Git", "CI/CD", "REST API", "GraphQL",
            "Machine Learning", "Deep Learning", "NLP", "Computer Vision",
            "Data Analysis", "Pandas", "NumPy", "TensorFlow", "PyTorch");
    private static final List<String> SUMMARY_KEYWORDS = List.of("summary", "profile", "objective", "about");

    private final AiService aiService;

    /** Extract text from the PDF and run the heuristic field extractors. */
    public Map<String, Object> parsePdf(String filePath) {
        try (PDDocument document = Loader.loadPDF(new File(filePath))) {
            StringBuilder raw = new StringBuilder();
            int pages = document.getNumberOfPages();
            PDFTextStripper stripper = new PDFTextStripper();
            for (int i = 1; i <= pages; i++) {
                stripper.setStartPage(i);
                stripper.setEndPage(i);
                raw.append(stripper.getText(document)).append("\n");
            }
            String text = cleanText(raw.toString());

            Map<String, Object> result = new LinkedHashMap<>();
            result.put("raw_text", text);
            result.put("full_name", extractName(text));
            result.put("email", extractEmail(text));
            result.put("phone", extractPhone(text));
            result.put("skills", extractSkills(text));
            result.put("summary", extractSummary(text));
            return result;
        } catch (Exception e) {
            throw new RuntimeException("Failed to parse PDF: " + e.getMessage(), e);
        }
    }

    /**
     * AI-assisted extraction (mirrors resume_parser.parse_with_ai): never throws,
     * returns {"error": ..., "fallback": true} when no provider is available or
     * the call fails.
     */
    public Map<String, Object> parseWithAi(String text) {
        return aiService.parseResumeText(text);
    }

    /** Mirror of _clean_text: collapse whitespace, then newlines, then strip. */
    public String cleanText(String text) {
        if (text == null) return "";
        String out = text.replaceAll("(?U)\\s+", " ");
        out = out.replaceAll("\\n+", "\n");
        return out.strip();
    }

    public String extractName(String text) {
        String[] lines = text.split("\n", -1);
        if (lines.length > 0) {
            String firstLine = lines[0].strip();
            if (firstLine.length() < 50 && !NAME_EXCLUDE.matcher(firstLine.toLowerCase(Locale.ROOT)).find()) {
                return firstLine;
            }
        }
        return null;
    }

    public String extractEmail(String text) {
        Matcher m = EMAIL_PATTERN.matcher(text);
        return m.find() ? m.group(0) : null;
    }

    public String extractPhone(String text) {
        for (Pattern pattern : PHONE_PATTERNS) {
            Matcher m = pattern.matcher(text);
            if (m.find()) return m.group(0);
        }
        return null;
    }

    public List<String> extractSkills(String text) {
        List<String> found = new ArrayList<>();
        String lower = text.toLowerCase(Locale.ROOT);
        for (String skill : COMMON_SKILLS) {
            if (lower.contains(skill.toLowerCase(Locale.ROOT))) {
                found.add(skill);
            }
        }
        return found;
    }

    public String extractSummary(String text) {
        String[] lines = text.split("\n", -1);
        for (int i = 0; i < lines.length; i++) {
            String lineLower = lines[i].toLowerCase(Locale.ROOT);
            boolean matched = false;
            for (String keyword : SUMMARY_KEYWORDS) {
                if (lineLower.contains(keyword)) {
                    matched = true;
                    break;
                }
            }
            if (!matched) continue;
            List<String> summaryLines = new ArrayList<>();
            int end = Math.min(i + 5, lines.length);
            for (int j = i + 1; j < end; j++) {
                if (!lines[j].strip().isEmpty()) summaryLines.add(lines[j].strip());
                if (String.join(" ", summaryLines).length() > 300) break;
            }
            if (!summaryLines.isEmpty()) return String.join(" ", summaryLines);
        }
        return null;
    }
}
