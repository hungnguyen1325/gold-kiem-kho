package vn.futurix.gold.features.sales.enums;

/** Chiều của một dòng hóa đơn (cột sales.invoice_lines.kind). */
public enum InvoiceLineKind {
    /** Cửa hàng bán ra: một món có tem trong kho. */
    SELL,
    /** Cửa hàng mua vào: vàng khách bán lại. */
    BUY
}
