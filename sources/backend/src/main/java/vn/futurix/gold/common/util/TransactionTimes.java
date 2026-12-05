package vn.futurix.gold.common.util;

import java.time.*;

public final class TransactionTimes {
    private TransactionTimes() {}
    public static LocalTime resolve(LocalDate date, LocalTime requested, LocalTime previous, boolean isNew) {
        if (requested != null) return requested.withNano(0);
        if (!isNew) return previous;
        var now = ZonedDateTime.now(ZoneId.of("Asia/Bangkok"));
        return now.toLocalDate().equals(date) ? now.toLocalTime().withNano(0) : null;
    }
}
