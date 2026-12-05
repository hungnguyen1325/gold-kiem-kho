package vn.futurix.gold.features.assistant.services;

import vn.futurix.gold.features.assistant.dtos.AssistantChat;

import java.util.List;

/**
 * Một nhà cung cấp AI cho trợ lý: dịch vụ theo chuẩn OpenAI như OpenAI, OpenRouter
 * (OpenAiCompatibleChatEngine). Chọn bằng app.ai.provider; các công cụ tra dữ liệu (AssistantTools) dùng chung.
 */
public interface ChatEngine {

    /**
     * Trả lời cuộc trò chuyện, được gọi các công cụ chỉ đọc. {@code turns} đã gộp sẵn: bắt đầu và kết thúc bằng lượt
     * "user", hai vai xen kẽ.
     */
    AssistantChat.Response chat(List<AssistantChat.Turn> turns);

    /** Một câu hỏi, một câu trả lời chữ, không dùng công cụ (vd. nhận xét báo cáo cuối ngày). */
    String complete(String prompt);
}
