package vn.futurix.gold;

import org.junit.jupiter.api.Test;
import vn.futurix.gold.features.assistant.repositories.AssistantRepository;
import vn.futurix.gold.features.assistant.services.QuickAnswerService;
import vn.futurix.gold.features.assistant.services.AssistantTools;
import java.time.LocalDate;
import java.util.Map;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class QuickAnswerTests {
    @Test void distinguishesAmountsToCollectAndPayWithoutClaimingEverythingSettled() {
        var repository = mock(AssistantRepository.class);
        when(repository.pendingTotals(null)).thenReturn(Map.of("invoices", 2, "receivable", 120000, "payable", 80000));
        String answer = new QuickAnswerService(repository).answer("pending", null, "tất cả chi nhánh");
        assertTrue(answer.contains("120.000 đ"));
        assertTrue(answer.contains("80.000 đ"));
        assertTrue(answer.contains("Tất cả ngày"));
        assertFalse(answer.contains("đã thu chi xong"));
    }

    @Test void doesNotConvertQueryFailureIntoZero() {
        var repository = mock(AssistantRepository.class);
        when(repository.pendingTotals(null)).thenThrow(new IllegalStateException("Database unavailable"));
        assertThrows(IllegalStateException.class, () -> new QuickAnswerService(repository).answer("pending", null, "tất cả chi nhánh"));
    }

    @Test void doesNotDivideByZeroForPreviousPeriodAndExplainsPartialDay() {
        var repository = mock(AssistantRepository.class);
        LocalDate today = LocalDate.now(AssistantTools.ZONE);
        when(repository.salesTotals(null, today, today)).thenReturn(Map.of("net_revenue", 150000, "invoices", 1, "items_sold", 2));
        when(repository.salesTotals(null, today.minusDays(1), today.minusDays(1))).thenReturn(Map.of("net_revenue", 0, "invoices", 0, "items_sold", 0));
        String answer = new QuickAnswerService(repository).answer("revenue", null, "tất cả chi nhánh");
        assertTrue(answer.contains("150.000 đ"));
        assertTrue(answer.contains("Không tính tỷ lệ"));
        assertTrue(answer.contains("hôm qua tính cả ngày"));
    }
}
