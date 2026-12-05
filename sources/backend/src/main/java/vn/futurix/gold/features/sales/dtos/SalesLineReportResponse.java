package vn.futurix.gold.features.sales.dtos;

import vn.futurix.gold.features.sales.entities.SalesInvoice;
import vn.futurix.gold.features.sales.entities.SalesInvoiceLine;
import vn.futurix.gold.features.sales.enums.InvoiceLineKind;
import vn.futurix.gold.features.catalog.entities.Product;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

/**
 * Một dòng hóa đơn kèm thông tin đầu hóa đơn và tiền vốn của món, dùng cho báo cáo bán hàng
 * (bảng kê, tổng hợp lãi lỗ, chi tiết lãi từng mặt hàng). Tiền: đồng; trọng lượng: chỉ.
 */
public record SalesLineReportResponse(
        UUID invoiceId,
        String invoiceNo,
        LocalDate invoiceDate,
        java.time.LocalTime transactionTime,
        UUID customerId,
        String customerName,
        String customerPhone,
        String staffName,
        BigDecimal discountAmount,
        int lineNo,
        InvoiceLineKind kind,
        UUID productId,
        UUID productGroupId,
        String productGroupName,
        String code,
        String subCode,
        String name,
        String goldTypeCode,
        int qty,
        BigDecimal totalWeight,
        BigDecimal stoneWeight,
        BigDecimal goldWeight,
        BigDecimal price,
        BigDecimal laborFee,
        BigDecimal stoneFee,
        BigDecimal amount,
        BigDecimal capitalCost,
        String note
) {
    public static SalesLineReportResponse of(SalesInvoiceLine l) {
        SalesInvoice i = l.getInvoice();
        var product = l.getProduct();
        var group = product == null ? null : product.getGroup();
        return new SalesLineReportResponse(
                i.getUuid(), i.getInvoiceNo(), i.getInvoiceDate(), i.getTransactionTime(),
                i.getCustomer() == null ? null : i.getCustomer().getUuid(),
                i.getCustomerName(), i.getCustomerPhone(), i.getStaffName(),
                i.getDiscountAmount(),
                l.getLineNo(), l.getKind(),
                product == null ? null : product.getUuid(),
                group == null ? null : group.getUuid(),
                group == null ? null : group.getName(),
                l.getCode(), l.getSubCode(), l.getName(), l.getGoldTypeCode(), l.getQty(),
                l.getTotalWeight(), l.getStoneWeight(),
                l.getTotalWeight().subtract(l.getStoneWeight()),
                l.getPrice(), l.getLaborFee(), l.getStoneFee(), l.getAmount(),
                capitalCost(product),
                l.getNote());
    }

    /** Tiền vốn của món; chưa nhập giá vốn thì cộng giá mua, công và đá. */
    private static BigDecimal capitalCost(Product product) {
        if (product == null) return null;
        BigDecimal cost = product.getCapitalCost();
        if (cost != null && cost.signum() > 0) return cost;
        return product.getPurchasePrice().add(product.getCostLaborFee()).add(product.getCostStoneFee());
    }
}
