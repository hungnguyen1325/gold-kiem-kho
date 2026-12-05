package vn.futurix.gold.common.util;

import java.time.*;

/** Giờ giao dịch của chứng từ: luôn có (cột NOT NULL từ V25). */
public final class TransactionTimes {
    private static final ZoneId ZONE = ZoneId.of("Asia/Bangkok");

    private TransactionTimes() {}

    /**
     * Giờ người dùng nhập nếu có; sửa chứng từ mà không nhập thì giữ giờ cũ;
     * còn lại (chứng từ mới, kể cả lập cho ngày khác hôm nay) lấy giờ hiện tại lúc lập.
     */
    public static LocalTime resolve(LocalDate date, LocalTime requested, LocalTime previous, boolean isNew) {
        if (requested != null) return requested.withNano(0);
        if (!isNew && previous != null) return previous;
        return LocalTime.now(ZONE).withNano(0);
    }
}
