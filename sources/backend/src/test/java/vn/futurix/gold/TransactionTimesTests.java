package vn.futurix.gold;

import org.junit.jupiter.api.Test;
import java.time.*;
import vn.futurix.gold.common.util.TransactionTimes;
import static org.junit.jupiter.api.Assertions.*;

class TransactionTimesTests {
    @Test void preservesSecondsAndDropsFractions() {
        assertEquals(LocalTime.of(9, 15, 42), TransactionTimes.resolve(LocalDate.of(2026, 9, 5), LocalTime.of(9, 15, 42, 123), null, true));
    }
    @Test void doesNotInventTimeForHistoricalDocuments() {
        assertNull(TransactionTimes.resolve(LocalDate.of(2000, 1, 1), null, null, true));
    }
    @Test void editingWithoutTimeKeepsExistingTime() {
        var time = LocalTime.of(16, 20, 59);
        assertEquals(time, TransactionTimes.resolve(LocalDate.now(), null, time, false));
        assertNull(TransactionTimes.resolve(LocalDate.now(), null, null, false));
    }
    @Test void newDocumentTodayGetsBusinessTimeToSeconds() {
        var date = LocalDate.now(ZoneId.of("Asia/Bangkok"));
        var time = TransactionTimes.resolve(date, null, null, true);
        assertNotNull(time);
        assertEquals(0, time.getNano());
    }
}
