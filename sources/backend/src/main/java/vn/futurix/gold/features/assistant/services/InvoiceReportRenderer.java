package vn.futurix.gold.features.assistant.services;

import com.fasterxml.jackson.databind.JsonNode;
import java.text.NumberFormat;
import java.util.Locale;

/** Format trusted query results without asking a language model to copy money or compute totals. */
public final class InvoiceReportRenderer {
    private InvoiceReportRenderer() {}

    public static String render(JsonNode report) {
        var rows = report.path("invoices");
        StringBuilder text = new StringBuilder("**Bảng kê hóa đơn mua bán**\n\n");
        text.append("Phạm vi: ").append(cell(report.path("branch"))).append(".\n\n");
        text.append("Kỳ: ").append(cell(report.path("from"))).append(" đến ").append(cell(report.path("to")))
                .append(" · Trạng thái: ").append(status(report.path("status").asText())).append(".\n\n")
                .append("Có **").append(report.path("total").asLong()).append(" hóa đơn** phù hợp; đang hiển thị **")
                .append(rows.size()).append("** hóa đơn");
        if (!rows.isEmpty()) text.append(" từ vị trí ").append(report.path("offset").asInt() + 1);
        text.append(".\n\n");
        if (rows.isEmpty()) return text.append("Không có hóa đơn trong phạm vi tra cứu. Điều này không đồng nghĩa mọi giao dịch đã thanh toán.").toString();
        for (var row : rows) {
            text.append("**").append(cell(row.path("invoice_no"))).append(" · ").append(cell(row.path("branch"))).append("**\n\n")
                    .append("Ngày giờ: ").append(cell(row.path("date"))).append(" ").append(cell(row.path("time")))
                    .append(" · ").append(status(row.path("status").asText())).append("\n\n")
                    .append("Khách: ").append(cell(row.path("customer_name"))).append(" · Nhân viên: ").append(cell(row.path("employee"))).append("\n\n")
                    .append("| Tiền bán | Tiền mua vào | Chiết khấu | Khách trả (+) / cửa hàng trả (−) |\n|---:|---:|---:|---:|\n| ")
                    .append(money(row.path("sell_amount"))).append(" | ").append(money(row.path("buy_amount"))).append(" | ")
                    .append(money(row.path("discount_amount"))).append(" | ").append(money(row.path("net_amount"))).append(" |\n\n")
                    .append("| Loại | Mã món / Tên món | SL | Tổng TL (chỉ) | TL đá (chỉ) | Đơn giá (đ/chỉ) | Thành tiền |\n|---|---|---:|---:|---:|---:|---:|\n");
            for (var line : row.path("lines")) {
                text.append("| ").append("SELL".equals(line.path("kind").asText()) ? "Bán" : "Mua")
                        .append(" | ").append(cell(line.path("code"))).append(" · ").append(cell(line.path("name")))
                        .append(" | ").append(number(line.path("qty"))).append(" | ").append(number(line.path("total_weight")))
                        .append(" | ").append(number(line.path("stone_weight"))).append(" | ").append(number(line.path("price")))
                        .append(" | ").append(money(line.path("amount"))).append(" |\n");
            }
            if (row.path("lines_truncated").asBoolean()) text.append("\n_Chưa hiển thị hết dòng hàng của hóa đơn này; cần tra riêng mã hóa đơn._\n");
            text.append("\n");
        }
        if (report.path("has_more").asBoolean()) text.append("**Còn hóa đơn ở trang tiếp theo**, chưa phải toàn bộ danh sách.\n\n");
        return text.append("Thành tiền dòng lấy từ chứng từ, chưa phân bổ chiết khấu toàn hóa đơn. Số liệu trên là hóa đơn mua bán, không phải mọi loại phiếu trong phần mềm.").toString();
    }

    private static String status(String value) {
        return switch (value) { case "SETTLED" -> "Đã thu chi"; case "PENDING" -> "Hóa đơn treo"; case "DELETED" -> "Đã xóa"; default -> "Tất cả, trừ đã xóa"; };
    }
    private static String cell(JsonNode value) {
        if (value.isNull() || value.isMissingNode() || value.asText().isBlank()) return "Chưa ghi nhận";
        return value.asText().replace('|', '｜').replace('*', '＊').replace('_', '＿').replace('`', 'ˋ').replace('\n', ' ').replace('\r', ' ');
    }
    private static String number(JsonNode value) {
        if (!value.isNumber()) return "Chưa ghi nhận";
        var format = NumberFormat.getNumberInstance(Locale.forLanguageTag("vi-VN"));
        format.setMaximumFractionDigits(4);
        return format.format(value.decimalValue());
    }
    private static String money(JsonNode value) { return number(value) + " đ"; }
}
