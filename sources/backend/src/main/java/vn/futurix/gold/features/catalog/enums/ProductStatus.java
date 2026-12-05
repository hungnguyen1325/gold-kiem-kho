package vn.futurix.gold.features.catalog.enums;

/** Kiểu catalog.product_status: vòng đời một món hàng. */
public enum ProductStatus {
    /** Có trong danh mục, chưa nhập kho. */
    DRAFT,
    /** Đang trong kho. */
    IN_STOCK,
    /** Đã bán. */
    SOLD,
    /** Đã xuất kho (trả NCC, đem nấu, hư hỏng…), không còn bán được. */
    ISSUED
}
