package et.edu.dbu.eventhub.service;

import com.google.zxing.BarcodeFormat;
import com.google.zxing.EncodeHintType;
import com.google.zxing.common.BitMatrix;
import com.google.zxing.qrcode.QRCodeWriter;
import et.edu.dbu.eventhub.model.Certificate;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.common.PDRectangle;
import org.apache.pdfbox.pdmodel.font.PDFont;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.apache.pdfbox.pdmodel.font.Standard14Fonts;
import org.apache.pdfbox.pdmodel.graphics.image.PDImageXObject;
import org.springframework.stereotype.Service;

import java.awt.Color;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.util.*;

/**
 * Generates high-resolution landscape A4 PDF certificates using Apache PDFBox
 * with university branding, customizable templates, organizer logos/signatures,
 * selective participant database fields, and embedded ZXing QR verification codes.
 */
@Service
public class CertificatePdfService {

    private static final float PAGE_WIDTH = PDRectangle.A4.getHeight();  // 841.89 pt (landscape)
    private static final float PAGE_HEIGHT = PDRectangle.A4.getWidth();  // 595.28 pt

    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(8))
            .followRedirects(HttpClient.Redirect.NORMAL)
            .build();

    public byte[] generatePdf(Certificate cert) throws IOException {
        if (cert == null) {
            throw new IllegalArgumentException("Certificate is required.");
        }

        String template = normalizeTemplate(cert.getTemplateId());
        Palette palette = paletteFor(template);
        Set<String> fields = parseIncludedFields(cert.getIncludedFields());

        try (PDDocument doc = new PDDocument(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            PDPage page = new PDPage(new PDRectangle(PAGE_WIDTH, PAGE_HEIGHT));
            doc.addPage(page);

            PDFont serifBold = new PDType1Font(Standard14Fonts.FontName.TIMES_BOLD);
            PDFont serifRegular = new PDType1Font(Standard14Fonts.FontName.TIMES_ROMAN);
            PDFont serifItalic = new PDType1Font(Standard14Fonts.FontName.TIMES_ITALIC);
            PDFont sansBold = new PDType1Font(Standard14Fonts.FontName.HELVETICA_BOLD);
            PDFont sansRegular = new PDType1Font(Standard14Fonts.FontName.HELVETICA);

            try (PDPageContentStream cs = new PDPageContentStream(doc, page)) {
                // 1. Background & Template Borders
                cs.setNonStrokingColor(palette.background);
                cs.addRect(0, 0, PAGE_WIDTH, PAGE_HEIGHT);
                cs.fill();

                if ("modern-blue".equals(template)) {
                    // Top architectural band
                    cs.setNonStrokingColor(palette.primary);
                    cs.addRect(0, PAGE_HEIGHT - 64f, PAGE_WIDTH, 64f);
                    cs.fill();
                    // Bottom subtle accent strip
                    cs.addRect(0, 0, PAGE_WIDTH, 14f);
                    cs.fill();
                }

                // Outer border
                cs.setStrokingColor(palette.primary);
                cs.setLineWidth(2.4f);
                cs.addRect(24f, 24f, PAGE_WIDTH - 48f, PAGE_HEIGHT - 48f);
                cs.stroke();

                // Inner ornamental border
                cs.setStrokingColor(palette.accent);
                cs.setLineWidth(0.9f);
                cs.addRect(34f, 34f, PAGE_WIDTH - 68f, PAGE_HEIGHT - 68f);
                cs.stroke();

                // Corner accent marks
                drawCornerMarks(cs, palette.accent, 34f, 34f, PAGE_WIDTH - 68f, PAGE_HEIGHT - 68f);

                // 2. University Crest & Optional Organizer Logo
                PDImageXObject uniLogo = loadUniversityCrest(doc);
                PDImageXObject orgLogo = loadRemoteOrDataImage(doc, cert.getLogoUrl());

                float headerTopY = "modern-blue".equals(template) ? PAGE_HEIGHT - 42f : PAGE_HEIGHT - 74f;
                if ("modern-blue".equals(template)) {
                    if (uniLogo != null) {
                        cs.drawImage(uniLogo, 44f, PAGE_HEIGHT - 54f, 40f, 40f);
                    }
                    if (orgLogo != null) {
                        cs.drawImage(orgLogo, PAGE_WIDTH - 92f, PAGE_HEIGHT - 54f, 48f, 40f);
                    }
                    drawCenteredText(cs, sansBold, 11.5f, Color.WHITE,
                            "DEBRE BIRHAN UNIVERSITY  |  UNICONNECT OFFICIAL CREDENTIAL",
                            PAGE_WIDTH / 2f, PAGE_HEIGHT - 36f);
                } else {
                    if (uniLogo != null) {
                        cs.drawImage(uniLogo, PAGE_WIDTH / 2f - 24f, PAGE_HEIGHT - 96f, 48f, 48f);
                    }
                    if (orgLogo != null) {
                        cs.drawImage(orgLogo, PAGE_WIDTH - 122f, PAGE_HEIGHT - 102f, 64f, 52f);
                    }
                    float brandY = uniLogo != null ? PAGE_HEIGHT - 114f : headerTopY;
                    drawCenteredText(cs, sansBold, 10.5f, palette.primary,
                            "DEBRE BIRHAN UNIVERSITY  |  OFFICE OF STUDENT AFFAIRS & EVENTS",
                            PAGE_WIDTH / 2f, brandY);
                }

                // 3. Certificate Title & Subtitle
                float titleY = "modern-blue".equals(template) ? PAGE_HEIGHT - 122f : PAGE_HEIGHT - 156f;
                String certTitle = safeWinAnsi(nonBlank(cert.getTitle(), "Certificate of Completion"));
                List<String> titleLines = wrapText(certTitle, serifBold, 28f, PAGE_WIDTH - 160f);
                for (String line : titleLines) {
                    drawCenteredText(cs, serifBold, 28f, palette.ink, line, PAGE_WIDTH / 2f, titleY);
                    titleY -= 32f;
                }

                // Divider under title
                cs.setStrokingColor(palette.accent);
                cs.setLineWidth(1.2f);
                cs.moveTo(PAGE_WIDTH / 2f - 95f, titleY + 12f);
                cs.lineTo(PAGE_WIDTH / 2f + 95f, titleY + 12f);
                cs.stroke();

                float cursorY = titleY - 18f;
                drawCenteredText(cs, serifItalic, 13f, palette.muted,
                        "This certificate is proudly presented to", PAGE_WIDTH / 2f, cursorY);

                // 4. Participant Name (always prominent)
                cursorY -= 38f;
                String recipientName = safeWinAnsi(nonBlank(cert.getRecipientName(), "Verified Participant"));
                drawCenteredText(cs, serifBold, 30f, palette.primary, recipientName, PAGE_WIDTH / 2f, cursorY);

                // Underline below recipient name
                float nameWidth = Math.min(460f, Math.max(240f, getStringWidth(serifBold, 30f, recipientName) + 40f));
                cs.setStrokingColor(palette.hairline);
                cs.setLineWidth(0.9f);
                cs.moveTo(PAGE_WIDTH / 2f - nameWidth / 2f, cursorY - 9f);
                cs.lineTo(PAGE_WIDTH / 2f + nameWidth / 2f, cursorY - 9f);
                cs.stroke();

                // 5. Selective Retrieved Participant Data Fields (controlled by organizer)
                List<String> participantMetaParts = new ArrayList<>();
                if (fields.contains("universityId") && isPresent(cert.getRecipientUniversityId())) {
                    participantMetaParts.add("University ID: " + safeWinAnsi(cert.getRecipientUniversityId()));
                }
                if (fields.contains("department") && isPresent(cert.getRecipientDepartment())) {
                    participantMetaParts.add("Department: " + safeWinAnsi(cert.getRecipientDepartment()));
                }
                if (fields.contains("email") && isPresent(cert.getRecipientEmail())) {
                    participantMetaParts.add("Email: " + safeWinAnsi(cert.getRecipientEmail()));
                }
                if (fields.contains("ticketId") && isPresent(cert.getTicketId())) {
                    participantMetaParts.add("Pass ID: " + safeWinAnsi(cert.getTicketId()));
                }

                if (!participantMetaParts.isEmpty()) {
                    cursorY -= 26f;
                    String metaLine = String.join("   |   ", participantMetaParts);
                    List<String> metaLines = wrapText(metaLine, sansRegular, 10f, PAGE_WIDTH - 160f);
                    for (String ml : metaLines) {
                        drawCenteredText(cs, sansRegular, 10f, palette.muted, ml, PAGE_WIDTH / 2f, cursorY);
                        cursorY -= 14f;
                    }
                } else {
                    cursorY -= 14f;
                }

                // 6. Event Name & Description
                cursorY -= 14f;
                drawCenteredText(cs, serifRegular, 12.5f, palette.muted,
                        "for verified attendance and successful completion of", PAGE_WIDTH / 2f, cursorY);

                cursorY -= 25f;
                String eventName = safeWinAnsi(nonBlank(cert.getEventName(), "DBU Campus Event"));
                List<String> eventLines = wrapText(eventName, sansBold, 17f, PAGE_WIDTH - 180f);
                for (String el : eventLines) {
                    drawCenteredText(cs, sansBold, 17f, palette.ink, el, PAGE_WIDTH / 2f, cursorY);
                    cursorY -= 21f;
                }

                if (isPresent(cert.getEventDescription())) {
                    String desc = safeWinAnsi(cert.getEventDescription());
                    List<String> descLines = wrapText(desc, sansRegular, 10f, PAGE_WIDTH - 220f);
                    int maxDesc = Math.min(2, descLines.size());
                    for (int i = 0; i < maxDesc; i++) {
                        drawCenteredText(cs, sansRegular, 10f, palette.muted, descLines.get(i), PAGE_WIDTH / 2f, cursorY);
                        cursorY -= 13f;
                    }
                }

                // Dates line
                String dateLine = buildDateLine(cert);
                if (!dateLine.isBlank()) {
                    cursorY -= 6f;
                    drawCenteredText(cs, sansRegular, 10f, palette.muted, safeWinAnsi(dateLine), PAGE_WIDTH / 2f, cursorY);
                }

                // 7. Footer: Signature Section (Left), Metadata (Center), QR Verification (Right)
                float footerBaseY = 72f;

                // Left: Authorized Signature
                float sigCenterX = 165f;
                PDImageXObject sigImg = loadRemoteOrDataImage(doc, cert.getSignatureUrl());
                if (sigImg != null) {
                    cs.drawImage(sigImg, sigCenterX - 55f, footerBaseY + 34f, 110f, 38f);
                }
                cs.setStrokingColor(palette.hairline);
                cs.setLineWidth(1f);
                cs.moveTo(sigCenterX - 85f, footerBaseY + 28f);
                cs.lineTo(sigCenterX + 85f, footerBaseY + 28f);
                cs.stroke();

                String signatory = safeWinAnsi(nonBlank(cert.getSignatoryName(),
                        nonBlank(cert.getOrganizerName(), "Authorized Signatory")));
                String sigTitle = safeWinAnsi(nonBlank(cert.getSignatoryTitle(),
                        nonBlank(cert.getOrganizerName(), "Event Organizer · Debre Birhan University")));
                drawCenteredText(cs, sansBold, 10.5f, palette.ink, signatory, sigCenterX, footerBaseY + 13f);
                drawCenteredText(cs, sansRegular, 8.5f, palette.muted, sigTitle, sigCenterX, footerBaseY);

                // Center: Certificate ID & Issue Date & Organizer
                float centerX = PAGE_WIDTH / 2f;
                String certCode = safeWinAnsi(nonBlank(cert.getCertificateCode(), "CERT-DBU-2026"));
                drawCenteredText(cs, sansBold, 10f, palette.primary, "Certificate ID: " + certCode, centerX, footerBaseY + 30f);
                String issueStr = "Issued: " + safeWinAnsi(nonBlank(cert.getIssueDate(), "-"));
                if (cert.getHoursCompleted() > 0) {
                    issueStr += "  |  " + cert.getHoursCompleted() + " Credited Hours";
                }
                drawCenteredText(cs, sansRegular, 9f, palette.muted, issueStr, centerX, footerBaseY + 14f);
                String orgLine = safeWinAnsi(nonBlank(cert.getOrganizerName(), nonBlank(cert.getIssuer(), "UniConnect DBU")));
                drawCenteredText(cs, sansRegular, 8.5f, palette.muted, orgLine, centerX, footerBaseY);

                // Right: QR Verification Code
                float qrSize = 72f;
                float qrX = PAGE_WIDTH - 138f;
                float qrY = footerBaseY + 10f;
                drawQrMatrix(cs, certCode, qrX, qrY, qrSize, palette.primary);
                drawCenteredText(cs, sansBold, 7.5f, palette.muted, "SCAN TO VERIFY", qrX + qrSize / 2f, footerBaseY - 2f);
            }

            doc.save(out);
            return out.toByteArray();
        }
    }

    private void drawQrMatrix(PDPageContentStream cs, String content, float x, float y, float size, Color darkColor)
            throws IOException {
        try {
            QRCodeWriter writer = new QRCodeWriter();
            Map<EncodeHintType, Object> hints = Map.of(EncodeHintType.MARGIN, 1);
            BitMatrix matrix = writer.encode(content, BarcodeFormat.QR_CODE, 29, 29, hints);
            int width = matrix.getWidth();
            int height = matrix.getHeight();
            float cellW = size / width;
            float cellH = size / height;

            // Crisp white backing box
            cs.setNonStrokingColor(Color.WHITE);
            cs.addRect(x - 3f, y - 3f, size + 6f, size + 6f);
            cs.fill();

            cs.setNonStrokingColor(darkColor);
            for (int row = 0; row < height; row++) {
                for (int col = 0; col < width; col++) {
                    if (matrix.get(col, row)) {
                        float drawY = y + size - (row + 1) * cellH;
                        cs.addRect(x + col * cellW, drawY, cellW, cellH);
                    }
                }
            }
            cs.fill();
        } catch (Exception ignored) {
        }
    }

    private void drawCornerMarks(PDPageContentStream cs, Color color, float x, float y, float w, float h)
            throws IOException {
        float len = 14f;
        cs.setStrokingColor(color);
        cs.setLineWidth(2f);
        // Bottom-left
        cs.moveTo(x, y + len); cs.lineTo(x, y); cs.lineTo(x + len, y);
        // Bottom-right
        cs.moveTo(x + w - len, y); cs.lineTo(x + w, y); cs.lineTo(x + w, y + len);
        // Top-left
        cs.moveTo(x, y + h - len); cs.lineTo(x, y + h); cs.lineTo(x + len, y + h);
        // Top-right
        cs.moveTo(x + w - len, y + h); cs.lineTo(x + w, y + h); cs.lineTo(x + w, y + h - len);
        cs.stroke();
    }

    private PDImageXObject loadUniversityCrest(PDDocument doc) {
        for (String resourcePath : List.of("/images/dbu-crest.png", "/images/dbu-logo-gold.png")) {
            try (InputStream is = CertificatePdfService.class.getResourceAsStream(resourcePath)) {
                if (is != null) {
                    return PDImageXObject.createFromByteArray(doc, is.readAllBytes(), resourcePath);
                }
            } catch (Exception ignored) {
            }
        }
        List<Path> candidates = List.of(
                Path.of("frontend", "public", "images", "dbu-crest.png"),
                Path.of("frontend", "public", "images", "dbu-logo-gold.png"),
                Path.of("..", "frontend", "public", "images", "dbu-crest.png")
        );
        for (Path p : candidates) {
            try {
                if (Files.isRegularFile(p)) {
                    return PDImageXObject.createFromFileByContent(p.toFile(), doc);
                }
            } catch (Exception ignored) {
            }
        }
        return null;
    }

    private PDImageXObject loadRemoteOrDataImage(PDDocument doc, String rawUrl) {
        if (!isPresent(rawUrl)) return null;
        String trimmed = rawUrl.trim();
        try {
            if (trimmed.startsWith("data:image/")) {
                int comma = trimmed.indexOf(',');
                if (comma > 0) {
                    byte[] bytes = Base64.getDecoder().decode(trimmed.substring(comma + 1));
                    return PDImageXObject.createFromByteArray(doc, bytes, "inline-image");
                }
            } else if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
                HttpRequest req = HttpRequest.newBuilder()
                        .uri(URI.create(trimmed))
                        .timeout(Duration.ofSeconds(8))
                        .GET()
                        .build();
                HttpResponse<byte[]> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofByteArray());
                if (resp.statusCode() >= 200 && resp.statusCode() < 300 && resp.body() != null && resp.body().length > 0) {
                    return PDImageXObject.createFromByteArray(doc, resp.body(), "remote-image");
                }
            }
        } catch (Exception ignored) {
        }
        return null;
    }

    private void drawCenteredText(PDPageContentStream cs, PDFont font, float size, Color color,
                                  String text, float centerX, float y) throws IOException {
        String safe = safeWinAnsi(text);
        float w = getStringWidth(font, size, safe);
        cs.beginText();
        cs.setFont(font, size);
        cs.setNonStrokingColor(color);
        cs.newLineAtOffset(centerX - w / 2f, y);
        cs.showText(safe);
        cs.endText();
    }

    private float getStringWidth(PDFont font, float size, String text) throws IOException {
        return font.getStringWidth(safeWinAnsi(text)) / 1000f * size;
    }

    private List<String> wrapText(String text, PDFont font, float size, float maxWidth) throws IOException {
        String safe = safeWinAnsi(text);
        String[] words = safe.split("\\s+");
        List<String> lines = new ArrayList<>();
        StringBuilder current = new StringBuilder();
        for (String word : words) {
            String candidate = current.isEmpty() ? word : current + " " + word;
            if (getStringWidth(font, size, candidate) <= maxWidth || current.isEmpty()) {
                current = new StringBuilder(candidate);
            } else {
                lines.add(current.toString());
                current = new StringBuilder(word);
            }
        }
        if (!current.isEmpty()) lines.add(current.toString());
        return lines.isEmpty() ? List.of("") : lines;
    }

    private String buildDateLine(Certificate cert) {
        List<String> parts = new ArrayList<>();
        if (isPresent(cert.getEventDate())) parts.add("Event Date: " + cert.getEventDate());
        if (isPresent(cert.getCompletionDate())) parts.add("Completion Date: " + cert.getCompletionDate());
        return String.join("   |   ", parts);
    }

    private Set<String> parseIncludedFields(String raw) {
        if (!isPresent(raw)) {
            return Set.of("fullName", "universityId", "department");
        }
        Set<String> set = new LinkedHashSet<>();
        for (String part : raw.split(",")) {
            String clean = part.trim();
            if (!clean.isEmpty()) set.add(clean);
        }
        set.add("fullName");
        return set;
    }

    private String normalizeTemplate(String templateId) {
        if (templateId == null) return "classic-crest";
        return switch (templateId.trim().toLowerCase(Locale.ROOT)) {
            case "modern-blue", "modern" -> "modern-blue";
            case "minimal-gold", "minimal" -> "minimal-gold";
            default -> "classic-crest";
        };
    }

    private Palette paletteFor(String template) {
        return switch (template) {
            case "modern-blue" -> new Palette(
                    new Color(255, 255, 255),
                    new Color(15, 75, 125),
                    new Color(20, 118, 176),
                    new Color(23, 33, 43),
                    new Color(95, 108, 122),
                    new Color(203, 213, 225)
            );
            case "minimal-gold" -> new Palette(
                    new Color(252, 251, 248),
                    new Color(24, 24, 27),
                    new Color(184, 134, 11),
                    new Color(24, 24, 27),
                    new Color(100, 105, 114),
                    new Color(212, 208, 198)
            );
            default -> new Palette(
                    new Color(252, 249, 242),
                    new Color(15, 75, 125),
                    new Color(184, 134, 11),
                    new Color(23, 33, 43),
                    new Color(92, 102, 114),
                    new Color(210, 200, 180)
            );
        };
    }

    private String safeWinAnsi(String input) {
        if (input == null) return "";
        String normalized = input
                .replace('\u2013', '-')
                .replace('\u2014', '-')
                .replace('\u00B7', '|')
                .replace('\u2022', '*')
                .replace('\u2018', '\'')
                .replace('\u2019', '\'')
                .replace('\u201C', '"')
                .replace('\u201D', '"')
                .replace('\u2026', '.');
        StringBuilder sb = new StringBuilder(normalized.length());
        for (int i = 0; i < normalized.length(); i++) {
            char c = normalized.charAt(i);
            sb.append((c >= 32 && c <= 255) ? c : ' ');
        }
        return sb.toString().trim();
    }

    private boolean isPresent(String v) {
        return v != null && !v.isBlank();
    }

    private String nonBlank(String v, String fallback) {
        return isPresent(v) ? v.trim() : fallback;
    }

    private record Palette(Color background, Color primary, Color accent, Color ink, Color muted, Color hairline) {}
}

