package vn.futurix.gold.features.catalog.enums;

/** Kiểu catalog.pricing_method: cách tính giá bán của nhóm hàng (công thức cụ thể chốt sau). */
public enum PricingMethod {
    /** Theo trọng lượng vàng. */
    GOLD_WEIGHT,
    /** Theo tổng trọng lượng. */
    TOTAL_WEIGHT,
    /** Giá cố định. */
    FIXED_PRICE
}
