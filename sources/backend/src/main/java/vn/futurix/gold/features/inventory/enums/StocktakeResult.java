package vn.futurix.gold.features.inventory.enums;

/** Kết quả kiểm một món: khớp, thiếu (sổ có, quét không thấy), thừa (quét thấy, sổ không ghi ở kho này). */
public enum StocktakeResult {
    FOUND,
    MISSING,
    EXTRA
}
