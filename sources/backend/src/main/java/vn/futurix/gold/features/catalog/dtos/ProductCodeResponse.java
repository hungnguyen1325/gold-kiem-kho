package vn.futurix.gold.features.catalog.dtos;

/** Một cặp mã hàng (10 ký tự) + mã vạch (5 ký tự) chưa có trong chi nhánh. */
public record ProductCodeResponse(String code, String barcode) {
}
