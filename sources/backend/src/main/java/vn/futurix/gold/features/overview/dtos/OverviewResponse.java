package vn.futurix.gold.features.overview.dtos;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.UUID;

/**
 * Số liệu trang Tổng quan, tính sẵn ở server. Bán hàng chỉ tính hóa đơn đã thu chi (SETTLED) trong kỳ;
 * tồn kho là tồn hiện tại (không theo kỳ).
 */
public record OverviewResponse(
        LocalDate from,
        LocalDate to,
        Kpis kpis,
        Revenue revenue,
        List<TopGroup> topGroups,
        Stock stock,
        List<RecentInvoice> latest) {

    /** Tiền bán, tiền mua vào, số hóa đơn, số món bán ra trong kỳ. */
    public record Kpis(BigDecimal revenue, BigDecimal buyAmount, long invoices, long itemsSold) {
    }

    /** Doanh thu theo giờ (kỳ 1 ngày), theo ngày (≤ 90 ngày) hoặc theo tháng; có cả mốc trống. */
    public record Revenue(String unit, List<Bucket> buckets) {
    }

    public record Bucket(String label, BigDecimal value, long invoices) {
    }

    /** Nhóm hàng bán chạy (theo nhóm lá của món, chỉ tên nhóm đó). */
    public record TopGroup(UUID id, String name, long qty, BigDecimal revenue) {
    }

    public record Stock(long items, BigDecimal goldWeight, BigDecimal capitalCost, List<StockSlice> byGoldType) {
    }

    /** Tồn theo tuổi vàng, nặng nhất trước. */
    public record StockSlice(UUID goldTypeId, String code, long items, BigDecimal goldWeight) {
    }

    public record RecentInvoice(UUID id, String invoiceNo, LocalDate invoiceDate, LocalTime transactionTime,
                                String employeeName, BigDecimal sellAmount, BigDecimal buyAmount) {
    }
}
