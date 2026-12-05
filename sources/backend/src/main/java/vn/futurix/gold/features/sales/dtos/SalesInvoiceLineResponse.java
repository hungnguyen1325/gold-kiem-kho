package vn.futurix.gold.features.sales.dtos;

import vn.futurix.gold.features.sales.entities.SalesInvoiceLine;
import vn.futurix.gold.features.sales.enums.InvoiceLineKind;

import java.math.BigDecimal;
import java.util.UUID;

public record SalesInvoiceLineResponse(
        int lineNo,
        InvoiceLineKind kind,
        UUID productId,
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
        String note
) {
    public static SalesInvoiceLineResponse of(SalesInvoiceLine l) {
        return new SalesInvoiceLineResponse(l.getLineNo(), l.getKind(), l.getProduct() == null ? null : l.getProduct().getUuid(),
                l.getCode(), l.getSubCode(), l.getName(), l.getGoldTypeCode(), l.getQty(),
                l.getTotalWeight(), l.getStoneWeight(), l.getTotalWeight().subtract(l.getStoneWeight()),
                l.getPrice(), l.getLaborFee(), l.getStoneFee(), l.getAmount(), l.getNote());
    }
}
