package vn.futurix.gold.features.assistant.services;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.futurix.gold.features.assistant.repositories.AssistantRepository;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.text.NumberFormat;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.*;

/** Explicit quick actions: figures and presentation are deterministic, no model round trips. */
@Service
@RequiredArgsConstructor
public class QuickAnswerService {
    private final AssistantRepository repository;

    @Transactional(readOnly = true, isolation = org.springframework.transaction.annotation.Isolation.REPEATABLE_READ)
    public String answer(String action, UUID branch, String branchLabel) {
        if ("pending".equals(action)) {
            var totals = repository.pendingTotals(branch);
            return "**Hiện có " + number(totals.get("invoices")) + " hóa đơn treo chưa thu chi.**\n\n"
                    + "Phạm vi: " + branchLabel + " · Tất cả ngày lập hóa đơn.\n\n"
                    + "| Chỉ tiêu | Kết quả |\n|---|---:|\n"
                    + "| Hóa đơn chờ thu chi | " + number(totals.get("invoices")) + " |\n"
                    + "| Tiền chờ thu từ khách | " + number(totals.get("receivable")) + " đ |\n"
                    + "| Tiền chờ chi cho khách | " + number(totals.get("payable")) + " đ |\n\n"
                    + "Không bao gồm bản nháp và hóa đơn đã xóa. Xem chi tiết tại **Thu chi → Hóa đơn treo**.";
        }
        if ("revenue".equals(action)) {
            LocalDate today = LocalDate.now(AssistantTools.ZONE);
            var current = repository.salesTotals(branch, today, today);
            var previous = repository.salesTotals(branch, today.minusDays(1), today.minusDays(1));
            BigDecimal now = new BigDecimal(current.get("net_revenue").toString());
            BigDecimal before = new BigDecimal(previous.get("net_revenue").toString());
            BigDecimal change = now.subtract(before);
            var date = DateTimeFormatter.ofPattern("dd/MM/yyyy");
            return "**Doanh thu hôm nay: " + number(now) + " đ.**\n\n"
                    + "Phạm vi: " + branchLabel + " · Chỉ hóa đơn đã thu chi, chưa xóa.\n\n"
                    + "| Chỉ tiêu | Hôm nay " + today.format(date) + " | Hôm qua " + today.minusDays(1).format(date) + " |\n|---|---:|---:|\n"
                    + "| Doanh thu thuần | " + number(now) + " đ | " + number(before) + " đ |\n"
                    + "| Số hóa đơn | " + number(current.get("invoices")) + " | " + number(previous.get("invoices")) + " |\n"
                    + "| Số món bán | " + number(current.get("items_sold")) + " | " + number(previous.get("items_sold")) + " |\n\n"
                    + "**Chênh lệch:** " + number(change) + " đ. "
                    + (before.signum() == 0 ? "Không tính tỷ lệ thay đổi vì doanh thu hôm qua bằng 0."
                    : "Tỷ lệ thay đổi: " + number(change.multiply(BigDecimal.valueOf(100)).divide(before.abs(), 1, RoundingMode.HALF_UP)) + "%.")
                    + "\n\nHôm nay tính đến lúc tra cứu; hôm qua tính cả ngày. Doanh thu thuần là tiền bán trừ chiết khấu, không phải lợi nhuận.";
        }
        throw new IllegalArgumentException("Unknown quick action");
    }

    private static String number(Object value) {
        var format = NumberFormat.getNumberInstance(Locale.forLanguageTag("vi-VN"));
        format.setMaximumFractionDigits(1);
        return format.format(new BigDecimal(Objects.requireNonNull(value).toString()));
    }
}
