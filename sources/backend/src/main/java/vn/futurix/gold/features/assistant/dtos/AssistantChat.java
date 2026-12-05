package vn.futurix.gold.features.assistant.dtos;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

/** API trợ lý AI: yêu cầu (lịch sử trò chuyện) và câu trả lời (chữ + biểu đồ). */
public final class AssistantChat {

    private AssistantChat() {
    }

    /** Một lượt trong cuộc trò chuyện: role "user" hoặc "assistant", nội dung chữ. */
    public record Turn(
            @NotBlank @Pattern(regexp = "user|assistant") String role,
            @NotBlank @Size(max = 8000) String text) {
    }

    /** Lịch sử trò chuyện, lượt cuối là câu hỏi mới của người dùng. Giữ tối đa 40 lượt gần nhất. */
    public record Request(@NotEmpty @Size(max = 40) List<@Valid Turn> messages,
                          @Pattern(regexp = "pending|revenue") String quickAction,
                          @Valid Context context) {
    }

    /**
     * Ngữ cảnh lúc hỏi (tùy chọn): tab đang mở, chi nhánh đang chọn; report/from/to chỉ từ nút ✦ của màn.
     * Chuỗi ngắn, một dòng vì được ghép vào hướng dẫn cho AI.
     */
    public record Context(@Pattern(regexp = "[a-zA-Z]{1,32}") String module,
                          @Size(max = 60) @Pattern(regexp = "[^\\p{Cc}\\p{Zl}\\p{Zp}]*") String screen,
                          UUID branchId,
                          @Pattern(regexp = "revenue") String report,
                          LocalDate from,
                          LocalDate to) {
    }

    /** Một dãy số của biểu đồ (vd. "Doanh thu"), cùng độ dài với labels. */
    public record Series(String name, List<Double> values) {
    }

    /** Biểu đồ AI muốn hiển thị: bar / line / pie; unit là đơn vị trục số (vd. "đ", "chỉ"). */
    public record Chart(String type, String title, String unit, List<String> labels, List<Series> series) {
    }

    public record Response(String reply, List<Chart> charts) {
    }
}
