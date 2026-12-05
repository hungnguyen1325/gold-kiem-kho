package vn.futurix.gold.features.assistant.config;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;

import java.util.List;

/**
 * Trợ lý AI (OpenAI / OpenRouter / Gemini) và báo cáo cuối ngày: cấu hình app.ai.* trong application.yaml.
 * Thiếu khóa API thì app vẫn chạy, các tính năng AI báo "chưa cấu hình".
 */
@Configuration
@EnableScheduling // báo cáo cuối ngày chạy theo lịch (DailyReportService)
@EnableConfigurationProperties(AiConfig.Properties.class)
public class AiConfig {

    @ConfigurationProperties("app.ai")
    public record Properties(
            /* Nhà cung cấp AI: openai (mặc định) | openrouter | gemini. */
            String provider,
            /* OpenRouter (provider = openrouter). */
            OpenAiCompatible openrouter,
            /* Ollama trên máy backend (provider = ollama). */
            Ollama ollama,
            DailyReport dailyReport,
            OpenAiCompatible openai,
            /* Gemini qua lớp tương thích OpenAI của Google (provider = gemini). */
            OpenAiCompatible gemini
    ) {
        public OpenAiCompatible compatibleConfig() {
            return switch (providerName()) {
                case "openai" -> openai;
                case "gemini" -> gemini;
                default -> openrouter;
            };
        }
        /** Tên nhà cung cấp đang dùng, viết thường; mặc định openai. */
        public String providerName() {
            return provider == null || provider.isBlank() ? "openai" : provider.trim().toLowerCase();
        }
    }

    /** Dịch vụ AI theo chuẩn OpenAI Chat Completions (OpenRouter…): địa chỉ gốc, khóa, model. */
    public record OpenAiCompatible(String baseUrl, String apiKey, String model) {
    }

    /** Ollama: địa chỉ (vd. http://127.0.0.1:11434) và model (vd. qwen3.5:4b). */
    public record Ollama(String url, String model) {
    }

    /** Báo cáo cuối ngày gửi email: bật/tắt, lịch chạy (cron), người nhận, địa chỉ gửi. */
    public record DailyReport(boolean enabled, String cron, List<String> recipients, String from) {
    }
}
