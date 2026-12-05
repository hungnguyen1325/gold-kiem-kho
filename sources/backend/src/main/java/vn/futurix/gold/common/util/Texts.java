package vn.futurix.gold.common.util;

/** Chuẩn hóa chuỗi từ request. */
public final class Texts {

    private Texts() {
    }

    /** Bỏ khoảng trắng hai đầu; rỗng thành null. */
    public static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }

    /** "%từ khóa%" chữ thường cho LIKE; rỗng thành null (không lọc). */
    public static String likePattern(String keyword) {
        return keyword == null || keyword.isBlank() ? null : "%" + keyword.trim().toLowerCase(java.util.Locale.ROOT) + "%";
    }
}
