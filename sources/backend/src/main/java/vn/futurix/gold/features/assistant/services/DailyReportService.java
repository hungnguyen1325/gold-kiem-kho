package vn.futurix.gold.features.assistant.services;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.mail.MessagingException;
import jakarta.mail.internet.MimeMessage;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.core.env.Environment;
import org.springframework.http.HttpStatus;
import org.springframework.mail.MailException;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.web.util.HtmlUtils;
import vn.futurix.gold.exceptions.ApiException;
import vn.futurix.gold.features.assistant.config.AiConfig;
import vn.futurix.gold.features.assistant.repositories.AssistantRepository;

import java.math.BigDecimal;
import java.text.DecimalFormat;
import java.text.DecimalFormatSymbols;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * Báo cáo cuối ngày: gom số liệu trong ngày (bán hàng, so với hôm qua / tuần trước / tháng trước, chi nhánh, nhóm hàng,
 * nhân viên, hóa đơn treo, tồn kho, giá vàng), nhờ AI viết vài dòng nhận xét, rồi gửi email cho chủ tiệm.
 * Chạy tự động theo app.ai.daily-report.cron (giờ Việt Nam), hoặc gọi tay qua POST /api/assistant/daily-report.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class DailyReportService {

    private static final ObjectMapper JSON = new ObjectMapper();
    private static final DateTimeFormatter DAY = DateTimeFormatter.ofPattern("dd/MM/yyyy");
    private static final DateTimeFormatter WEEKDAY = DateTimeFormatter.ofPattern("EEEE", Locale.forLanguageTag("vi"));

    private static final String PROMPT = """
            Bạn viết phần nhận xét cho email "Báo cáo cuối ngày" gửi chủ tiệm vàng. Số liệu (JSON) ở dưới; bảng số chính
            đã có sẵn trong email nên KHÔNG chép lại toàn bộ bảng.

            Viết bằng tiếng Việt, tối đa khoảng 120 chữ, gồm:
            - Một câu tóm tắt ngày hôm nay (doanh thu thuần, tăng/giảm bao nhiêu % so với hôm qua và so với cùng thứ tuần trước).
            - 2 đến 4 gạch đầu dòng: điểm nổi bật (nhóm hàng, chi nhánh, nhân viên), tiến độ tháng so với cùng kỳ tháng trước,
              điều cần chú ý (hóa đơn treo, giá vàng biến động mạnh, ngày không có giao dịch…).
            Chỉ dùng số có trong dữ liệu, không bịa. Tiền viết kiểu 12.500.000 đ hoặc 1,25 tỷ; trọng lượng tính bằng chỉ.
            Định dạng: đoạn văn và gạch đầu dòng "- ", có thể **in đậm**. Không tiêu đề, không lời chào, không ký tên.

            Số liệu:
            """;

    private final OpenAiCompatibleChatEngine openRouter;
    private final AiConfig.Properties properties;
    private final AssistantRepository repository;
    private final ObjectProvider<JavaMailSender> mailSender;
    private final Environment environment;

    /** Kết quả một lần lập báo cáo: tiêu đề, nội dung HTML, người nhận (rỗng nếu chỉ xem trước). */
    public record Result(String subject, String html, List<String> sentTo) {
    }

    /** Chạy theo lịch: chỉ khi đã bật, có khóa AI và có người nhận. Lỗi chỉ ghi log. */
    @Scheduled(cron = "${app.ai.daily-report.cron:0 0 21 * * *}", zone = "Asia/Bangkok")
    public void scheduled() {
        AiConfig.DailyReport cfg = properties.dailyReport();
        if (cfg == null || !cfg.enabled()) return;
        try {
            Result result = run(LocalDate.now(AssistantTools.ZONE), true);
            log.info("Đã gửi báo cáo cuối ngày cho {}", result.sentTo());
        } catch (RuntimeException e) {
            log.error("Không gửi được báo cáo cuối ngày", e);
        }
    }

    /** Lập báo cáo cho ngày {@code day}; send = true thì gửi email, false thì chỉ trả về để xem trước. */
    public Result run(LocalDate day, boolean send) {
        Map<String, Object> facts = facts(day);
        String commentary = commentary(facts);
        @SuppressWarnings("unchecked")
        Map<String, Object> today = (Map<String, Object>) facts.get("today");
        String subject = "Báo cáo cuối ngày " + day.format(DAY) + " · Doanh thu " + money(today.get("net_revenue"));
        String html = html(day, facts, commentary);
        if (!send) return new Result(subject, html, List.of());

        List<String> recipients = recipients();
        if (recipients.isEmpty()) {
            throw ApiException.unprocessable("Chưa khai báo người nhận: DAILY_REPORT_RECIPIENTS trong file .env của backend.");
        }
        sendMail(recipients, subject, html);
        return new Result(subject, html, recipients);
    }

    // ------------------------------------------------------------------ số liệu

    private Map<String, Object> facts(LocalDate day) {
        LocalDate monthStart = day.withDayOfMonth(1);
        LocalDate prevMonthStart = monthStart.minusMonths(1);
        LocalDate prevMonthSameDay = day.minusMonths(1); // tự lùi về ngày cuối tháng nếu tháng trước ngắn hơn

        Map<String, Object> facts = new LinkedHashMap<>();
        facts.put("date", day.toString());
        facts.put("weekday", day.format(WEEKDAY));
        facts.put("today", repository.salesTotals(null, day, day));
        facts.put("yesterday", repository.salesTotals(null, day.minusDays(1), day.minusDays(1)));
        facts.put("same_weekday_last_week", repository.salesTotals(null, day.minusDays(7), day.minusDays(7)));
        facts.put("month_to_date", repository.salesTotals(null, monthStart, day));
        facts.put("last_month_same_period", repository.salesTotals(null, prevMonthStart, prevMonthSameDay));
        facts.put("today_by_branch", repository.salesSeries(null, day, day, "branch"));
        facts.put("today_top_groups", repository.topSelling(null, day, day, "product_group", 5));
        facts.put("today_staff", repository.staffSales(null, day, day));
        facts.put("pending_invoices", repository.pendingTotals(null));
        facts.put("stock_by_gold_type", repository.stock(null, "gold_type"));
        facts.put("gold_prices_now", repository.currentGoldPrices());
        return facts;
    }

    // ------------------------------------------------------------------ AI viết nhận xét

    private String commentary(Map<String, Object> facts) {
        String data;
        try {
            data = JSON.writeValueAsString(facts);
        } catch (JsonProcessingException e) {
            throw new IllegalStateException(e);
        }
        try {
            return openRouter.complete(PROMPT + data);
        } catch (ApiException e) {
            // Không có nhận xét AI vẫn gửi bảng số liệu.
            log.warn("AI không viết được nhận xét cuối ngày: {}", e.getMessage());
            return "";
        }
    }

    // ------------------------------------------------------------------ email

    private List<String> recipients() {
        AiConfig.DailyReport cfg = properties.dailyReport();
        if (cfg == null || cfg.recipients() == null) return List.of();
        return cfg.recipients().stream().map(String::trim).filter(s -> !s.isEmpty()).toList();
    }

    private void sendMail(List<String> to, String subject, String html) {
        JavaMailSender sender = mailSender.getIfAvailable();
        String host = environment.getProperty("spring.mail.host", "");
        if (sender == null || host.isBlank()) {
            throw ApiException.unprocessable("Chưa cấu hình máy chủ gửi mail: MAIL_HOST, MAIL_USERNAME, MAIL_PASSWORD trong file .env.");
        }
        AiConfig.DailyReport cfg = properties.dailyReport();
        String from = cfg != null && cfg.from() != null && !cfg.from().isBlank()
                ? cfg.from() : environment.getProperty("spring.mail.username", "");
        try {
            MimeMessage message = sender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, false, "UTF-8");
            if (!from.isBlank()) helper.setFrom(from);
            helper.setTo(to.toArray(String[]::new));
            helper.setSubject(subject);
            helper.setText(html, true);
            sender.send(message);
        } catch (MessagingException | MailException e) {
            log.warn("Gửi mail báo cáo cuối ngày lỗi: {}", e.getMessage());
            throw new ApiException(HttpStatus.BAD_GATEWAY, "Không gửi được email: " + e.getMessage());
        }
    }

    @SuppressWarnings("unchecked")
    private static String html(LocalDate day, Map<String, Object> facts, String commentary) {
        Map<String, Object> today = (Map<String, Object>) facts.get("today");
        Map<String, Object> yesterday = (Map<String, Object>) facts.get("yesterday");
        Map<String, Object> lastWeek = (Map<String, Object>) facts.get("same_weekday_last_week");
        Map<String, Object> month = (Map<String, Object>) facts.get("month_to_date");
        Map<String, Object> lastMonth = (Map<String, Object>) facts.get("last_month_same_period");
        Map<String, Object> pending = (Map<String, Object>) facts.get("pending_invoices");

        StringBuilder h = new StringBuilder();
        h.append("<div style=\"font-family:Segoe UI,Arial,sans-serif;color:#1f2937;max-width:640px\">");
        h.append("<h2 style=\"color:#13294B;margin:0 0 4px\">Báo cáo cuối ngày</h2>");
        h.append("<p style=\"margin:0 0 16px;color:#78716C\">").append(esc(capitalize(day.format(WEEKDAY))))
                .append(", ").append(day.format(DAY)).append("</p>");

        if (!commentary.isBlank()) {
            h.append("<div style=\"background:#FBF8F2;border-left:3px solid #E2B04A;padding:10px 14px;margin-bottom:16px\">")
                    .append(markdown(commentary)).append("</div>");
        }

        h.append(table(
                List.of("", "Hôm nay", "Hôm qua", "Cùng thứ tuần trước", "Tháng này", "Cùng kỳ tháng trước"),
                List.of(
                        row("Doanh thu thuần", "net_revenue", true, today, yesterday, lastWeek, month, lastMonth),
                        row("Tiền mua vào", "buy_amount", true, today, yesterday, lastWeek, month, lastMonth),
                        row("Số hóa đơn", "invoices", false, today, yesterday, lastWeek, month, lastMonth),
                        row("Số món bán", "items_sold", false, today, yesterday, lastWeek, month, lastMonth))));

        List<Map<String, Object>> branches = (List<Map<String, Object>>) facts.get("today_by_branch");
        if (branches.size() > 1) {
            h.append(heading("Theo chi nhánh hôm nay"));
            h.append(table(List.of("Chi nhánh", "Doanh thu thuần", "Hóa đơn"), branches.stream()
                    .map(b -> List.of(esc(str(b.get("label"))), money(b.get("net_revenue")), number(b.get("invoices"))))
                    .toList()));
        }
        List<Map<String, Object>> groups = (List<Map<String, Object>>) facts.get("today_top_groups");
        if (!groups.isEmpty()) {
            h.append(heading("Nhóm hàng bán chạy hôm nay"));
            h.append(table(List.of("Nhóm hàng", "Số món", "TL vàng (chỉ)", "Doanh thu", "Lãi gộp"), groups.stream()
                    .map(g -> List.of(esc(str(g.get("label"))), number(g.get("qty")), weight(g.get("gold_weight")),
                            money(g.get("revenue")), money(g.get("gross_profit"))))
                    .toList()));
        }
        List<Map<String, Object>> staff = (List<Map<String, Object>>) facts.get("today_staff");
        if (!staff.isEmpty()) {
            h.append(heading("Nhân viên hôm nay"));
            h.append(table(List.of("Nhân viên", "Hóa đơn", "Doanh thu thuần"), staff.stream()
                    .map(s -> List.of(esc(str(s.get("staff"))), number(s.get("invoices")), money(s.get("net_revenue"))))
                    .toList()));
        }
        long pendingCount = ((Number) pending.get("invoices")).longValue();
        if (pendingCount > 0) {
            h.append("<p style=\"color:#B5543A;margin:16px 0 0\"><b>Còn ").append(pendingCount)
                    .append(" hóa đơn treo</b> chưa thu chi, tổng ").append(money(pending.get("net_amount"))).append(".</p>");
        }
        h.append("<p style=\"color:#a8a29e;font-size:12px;margin-top:24px\">Email tự động từ phần mềm quản lý tiệm vàng.")
                .append(commentary.isBlank() ? "" : " Phần nhận xét do trợ lý AI viết từ số liệu trên; hãy kiểm tra lại số liệu quan trọng.")
                .append("</p></div>");
        return h.toString();
    }

    @SafeVarargs
    private static List<String> row(String label, String key, boolean isMoney, Map<String, Object>... periods) {
        List<String> cells = new java.util.ArrayList<>();
        cells.add("<b>" + esc(label) + "</b>");
        for (Map<String, Object> p : periods) cells.add(isMoney ? money(p.get(key)) : number(p.get(key)));
        return cells;
    }

    private static String heading(String text) {
        return "<h3 style=\"color:#13294B;font-size:15px;margin:20px 0 6px\">" + esc(text) + "</h3>";
    }

    /** Bảng: dòng tiêu đề nền xanh đậm chữ trắng; ô số căn phải. Ô đã được escape sẵn. */
    private static String table(List<String> headers, List<List<String>> rows) {
        String th = "padding:6px 10px;background:#13294B;color:#fff;font-weight:600;text-align:center;font-size:13px";
        String td = "padding:5px 10px;border-bottom:1px solid #E4DACB;font-size:13px";
        StringBuilder t = new StringBuilder("<table style=\"border-collapse:collapse;width:100%\"><tr>");
        headers.forEach(x -> t.append("<th style=\"").append(th).append("\">").append(esc(x)).append("</th>"));
        t.append("</tr>");
        for (int r = 0; r < rows.size(); r++) {
            String bg = r % 2 == 1 ? "background:#FBF8F2;" : "";
            t.append("<tr>");
            List<String> row = rows.get(r);
            for (int c = 0; c < row.size(); c++) {
                t.append("<td style=\"").append(bg).append(td).append(c > 0 ? ";text-align:right;white-space:nowrap" : "")
                        .append("\">").append(row.get(c)).append("</td>");
            }
            t.append("</tr>");
        }
        return t.append("</table>").toString();
    }

    /** Markdown đơn giản của AI → HTML: đoạn văn, gạch đầu dòng, **đậm**. Escape trước nên không chèn được HTML. */
    private static String markdown(String text) {
        StringBuilder out = new StringBuilder();
        boolean inList = false;
        for (String raw : text.split("\\R")) {
            String line = raw.strip();
            boolean bullet = line.startsWith("- ") || line.startsWith("* ") || line.startsWith("• ");
            if (bullet && !inList) out.append("<ul style=\"margin:6px 0;padding-left:20px\">");
            if (!bullet && inList) out.append("</ul>");
            inList = bullet;
            if (line.isEmpty()) continue;
            String body = esc(bullet ? line.substring(2).strip() : line).replaceAll("\\*\\*(.+?)\\*\\*", "<b>$1</b>");
            out.append(bullet ? "<li style=\"margin:2px 0\">" + body + "</li>" : "<p style=\"margin:4px 0\">" + body + "</p>");
        }
        if (inList) out.append("</ul>");
        return out.toString();
    }

    private static String esc(String s) {
        return HtmlUtils.htmlEscape(s == null ? "" : s, "UTF-8");
    }

    private static String str(Object o) {
        return o == null ? "" : o.toString();
    }

    private static String capitalize(String s) {
        return s.isEmpty() ? s : s.substring(0, 1).toUpperCase(Locale.forLanguageTag("vi")) + s.substring(1);
    }

    private static DecimalFormat format(String pattern) {
        return new DecimalFormat(pattern, DecimalFormatSymbols.getInstance(Locale.forLanguageTag("vi-VN")));
    }

    private static BigDecimal decimal(Object o) {
        if (o instanceof BigDecimal b) return b;
        if (o instanceof Number n) return new BigDecimal(n.toString());
        return BigDecimal.ZERO;
    }

    private static String money(Object o) {
        return format("#,##0").format(decimal(o)) + " đ";
    }

    private static String number(Object o) {
        return format("#,##0").format(decimal(o));
    }

    private static String weight(Object o) {
        return format("#,##0.000").format(decimal(o));
    }
}
