package vn.futurix.gold;

import org.junit.jupiter.api.Test;
import vn.futurix.gold.features.assistant.repositories.AssistantRepository;
import vn.futurix.gold.features.assistant.services.AssistantTools;
import java.time.LocalDate;
import java.util.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class InvoiceAssistantTests {
    @Test void reportShowsMissingValuesAndTruncationWithoutInventingNumbers() throws Exception {
        var json = new com.fasterxml.jackson.databind.ObjectMapper();
        var report = json.readTree("""
                {"from":"2026-12-05","to":"2026-12-05","branch":"Chi nhánh A","status":"SETTLED","total":2,"offset":0,"has_more":true,
                 "invoices":[{"invoice_no":"HD01","branch":"Chi nhánh A","status":"SETTLED","sell_amount":1234567,
                 "lines":[],"lines_truncated":true}]}
                """);
        String answer = vn.futurix.gold.features.assistant.services.InvoiceReportRenderer.render(report);
        assertTrue(answer.contains("1.234.567 đ"));
        assertTrue(answer.contains("Chưa ghi nhận"));
        assertTrue(answer.contains("Còn hóa đơn"));
        assertTrue(answer.contains("Chưa hiển thị hết dòng hàng"));
        assertTrue(answer.contains("Chi nhánh A"));
    }

    @Test void passesPeriodStatusAndDetailsWithBoundedPageSize() {
        var repository = mock(AssistantRepository.class);
        var day = LocalDate.of(2026, 12, 5);
        when(repository.invoiceSearch(null, day, day, "SETTLED", "", 50, 0, true)).thenReturn(Map.of("invoices", List.of(), "total", 0));
        var tools = new AssistantTools(repository);
        var outcome = tools.run("search_invoices", Map.of("from", day.toString(), "to", day.toString(), "include_lines", true, "limit", 999), new ArrayList<>());
        assertFalse(outcome.error());
        verify(repository).invoiceSearch(null, day, day, "SETTLED", "", 50, 0, true);
    }

    @Test void rejectsInventedIdAndInvalidStatusWithoutQuerying() {
        var repository = mock(AssistantRepository.class);
        var tools = new AssistantTools(repository);
        assertTrue(tools.run("invoice_detail", Map.of("invoice_id", "HD26120001"), new ArrayList<>()).error());
        assertTrue(tools.run("search_invoices", Map.of("status", "UNKNOWN"), new ArrayList<>()).error());
        verifyNoInteractions(repository);
    }
}
