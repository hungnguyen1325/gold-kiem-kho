package vn.futurix.gold.features.assistant.controllers;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import vn.futurix.gold.common.response.Success;
import vn.futurix.gold.features.assistant.dtos.AssistantChat;
import vn.futurix.gold.features.assistant.repositories.AssistantRepository;
import vn.futurix.gold.features.assistant.services.AssistantPrompt;
import vn.futurix.gold.features.assistant.services.DailyReportService;
import vn.futurix.gold.features.assistant.services.AssistantTools;

import java.time.LocalDate;

/** Trợ lý AI: /api/assistant/**. Cần đăng nhập; AI chỉ đọc dữ liệu. */
@RestController
@RequestMapping("/assistant")
@RequiredArgsConstructor
public class AssistantController {

    private final DailyReportService dailyReportService;
    private final vn.futurix.gold.features.assistant.services.OpenAiCompatibleChatEngine openRouter;
    private final vn.futurix.gold.features.assistant.services.QuickAnswerService quickAnswers;
    private final AssistantRepository repository;

    /** NDJSON on the authenticated servlet thread: preserves the caller's security context. */
    @PostMapping(value = "/chat/stream", produces = "application/x-ndjson")
    public void stream(@Valid @RequestBody AssistantChat.Request request, jakarta.servlet.http.HttpServletResponse response) throws java.io.IOException {
        response.setContentType("application/x-ndjson");
        response.setCharacterEncoding("UTF-8");
        response.setHeader("Cache-Control", "no-store");
        response.setHeader("X-Accel-Buffering", "no");
        var json = new com.fasterxml.jackson.databind.ObjectMapper();
        var output = response.getOutputStream();
        java.util.function.BiConsumer<String, Object> send = (type, data) -> {
            try {
                output.write((json.writeValueAsString(java.util.Map.of("type", type, "data", data)) + "\n").getBytes(java.nio.charset.StandardCharsets.UTF_8));
                output.flush();
            } catch (java.io.IOException e) { throw new java.io.UncheckedIOException(e); }
        };
        try {
            send.accept("status", "Đang tra cứu…");
            var context = request.context();
            String branchName = null;
            if (context != null && context.branchId() != null) {
                branchName = repository.branches().stream()
                        .filter(b -> context.branchId().toString().equals(String.valueOf(b.get("id"))))
                        .map(b -> String.valueOf(b.get("name"))).findFirst()
                        // Never fall back to all branches: the user would read another scope's figures as their own.
                        .orElseThrow(() -> vn.futurix.gold.exceptions.ApiException.unprocessable(
                                "Chi nhánh không tồn tại hoặc đã ngừng hoạt động. Chọn lại chi nhánh rồi hỏi lại."));
            }
            AssistantChat.Response result;
            if (request.quickAction() != null) {
                String text = quickAnswers.answer(request.quickAction(), context == null ? null : context.branchId(),
                        branchName == null ? "tất cả chi nhánh" : branchName);
                send.accept("delta", text);
                result = new AssistantChat.Response(text, java.util.List.of());
            } else {
                result = openRouter.chat(request.messages(), send, AssistantPrompt.context(context, branchName));
            }
            send.accept("done", java.util.Map.of("reply", result.reply(), "charts", result.charts(),
                    "checkedAt", java.time.OffsetDateTime.now(AssistantTools.ZONE).toString()));
        } catch (java.io.UncheckedIOException disconnected) {
            // Browser closed or cancelled: no further model calls.
        } catch (Exception e) {
            try { send.accept("error", e instanceof vn.futurix.gold.exceptions.ApiException ? e.getMessage()
                    : "Không lấy được dữ liệu. Chưa có kết quả hoàn chỉnh; vui lòng thử lại."); }
            catch (java.io.UncheckedIOException ignored) {}
        }
    }

    @PostMapping("/chat")
    public ResponseEntity<Success<AssistantChat.Response>> chat(@Valid @RequestBody AssistantChat.Request request) {
        return ResponseEntity.ok(Success.of(openRouter.chat(request.messages())));
    }

    /**
     * Lập báo cáo cuối ngày ngay (không chờ lịch): date bỏ trống = hôm nay; send=false chỉ trả về HTML để xem trước,
     * send=true gửi email cho người nhận đã cấu hình.
     */
    @PostMapping("/daily-report")
    public ResponseEntity<Success<DailyReportService.Result>> dailyReport(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
            @RequestParam(defaultValue = "false") boolean send) {
        LocalDate day = date != null ? date : LocalDate.now(AssistantTools.ZONE);
        return ResponseEntity.ok(Success.of(dailyReportService.run(day, send)));
    }
}
