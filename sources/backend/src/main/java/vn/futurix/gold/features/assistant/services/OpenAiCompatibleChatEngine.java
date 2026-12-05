package vn.futurix.gold.features.assistant.services;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import vn.futurix.gold.exceptions.ApiException;
import vn.futurix.gold.features.assistant.config.AiConfig;
import vn.futurix.gold.features.assistant.dtos.AssistantChat;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.*;
import java.util.function.BiConsumer;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.*;

/** OpenRouter tool calling; only the server-side read-only tool allowlist can execute. */
@Component
@Slf4j
@RequiredArgsConstructor
public class OpenAiCompatibleChatEngine implements ChatEngine {
    private static final ObjectMapper JSON = new ObjectMapper();
    private static final HttpClient HTTP = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(15)).build();
    private final AiConfig.Properties properties;
    private final AssistantTools tools;
    @Value("${app.ai.openrouter.reasoning-effort:none}")
    private String reasoningEffort = "none";
    /** Gemini 3/4 không tắt được suy nghĩ nên không nhận "none"; để trống thì không gửi trường này. */
    @Value("${app.ai.gemini.reasoning-effort:low}")
    private String geminiReasoningEffort = "low";

    @Override
    public AssistantChat.Response chat(List<AssistantChat.Turn> turns) {
        return chat(turns, null);
    }

    public AssistantChat.Response chat(List<AssistantChat.Turn> turns, BiConsumer<String, Object> events) {
        return chat(turns, events, "");
    }

    /** context: dòng ngữ cảnh lúc hỏi (AssistantPrompt.context), ghép sau dòng ngày; trống thì bỏ qua. */
    public AssistantChat.Response chat(List<AssistantChat.Turn> turns, BiConsumer<String, Object> events, String context) {
        if (turns.isEmpty() || !"user".equals(turns.getLast().role()))
            throw ApiException.unprocessable("Lượt cuối phải là câu hỏi của người dùng");
        List<Map<String, Object>> messages = new ArrayList<>();
        messages.add(Map.of("role", "system", "content", AssistantPrompt.SYSTEM + "\n" + AssistantPrompt.today()
                + (context == null || context.isBlank() ? "" : "\n" + context)));
        turns.forEach(t -> messages.add(Map.of("role", t.role(), "content", t.text())));
        List<AssistantChat.Chart> charts = new ArrayList<>();
        // Request-local only: never reuse financial figures across questions/users.
        Map<Map<String, Object>, String> results = new HashMap<>();
        long deadline = System.nanoTime() + Duration.ofSeconds(90).toNanos();
        boolean repeated = false;
        for (int step = 0; step < 6; step++) {
            boolean finalStep = step == 5 || repeated;
            if (finalStep) messages.add(Map.of("role", "system", "content",
                    "Trả lời ngay từ dữ liệu đã tra cứu. Nếu thiếu dữ liệu, nói rõ giới hạn; không đoán số liệu."));
            if (events != null) events.accept("reset", "");
            JsonNode message = call(messages, !finalStep, remaining(deadline), events);
            JsonNode calls = message.path("tool_calls");
            if (!calls.isArray() || calls.isEmpty()) {
                String reply = message.path("content").asText("");
                return new AssistantChat.Response(reply.isBlank() ? AssistantPrompt.EMPTY : reply, charts);
            }
            if (calls.size() > 20) throw new ApiException(HttpStatus.BAD_GATEWAY, "AI yêu cầu quá nhiều công cụ cùng lúc.");
            messages.add(JSON.convertValue(message, new TypeReference<Map<String, Object>>() {}));
            if (events != null) events.accept("status", "Đang tra cứu số liệu…");
            int cacheHits = 0;
            for (JsonNode use : calls) {
                String result;
                try {
                    Map<String, Object> input = JSON.readValue(use.path("function").path("arguments").asText("{}"), new TypeReference<>() {});
                    String name = use.path("function").path("name").asText();
                    Map<String, Object> key = Map.of("name", name, "input", input);
                    if (results.containsKey(key)) {
                        result = results.get(key);
                        cacheHits++;
                    } else {
                        long started = System.nanoTime();
                        var outcome = tools.run(name, input, charts);
                        result = outcome.content();
                        if (!outcome.error()) results.put(key, result);
                        log.info("AI tool={} elapsedMs={}", name, (System.nanoTime() - started) / 1_000_000);
                        if (!outcome.error() && "invoice_report".equals(name) && calls.size() == 1) {
                            String report = InvoiceReportRenderer.render(JSON.readTree(result));
                            if (events != null) { events.accept("reset", ""); events.accept("delta", report); }
                            return new AssistantChat.Response(report, charts);
                        }
                    }
                } catch (AssistantTools.ToolInputException e) {
                    result = e.getMessage();
                } catch (UncheckedIOException e) {
                    throw e;
                } catch (Exception e) {
                    result = "Không lấy được dữ liệu công cụ. Không suy đoán số liệu.";
                }
                messages.add(Map.of("role", "tool", "tool_call_id", use.path("id").asText(), "content", result));
            }
            repeated = cacheHits == calls.size();
        }
        return new AssistantChat.Response(AssistantPrompt.TOO_MANY_STEPS, charts);
    }

    @Override
    public String complete(String prompt) {
        return call(List.of(Map.of("role", "user", "content", prompt)), false, Duration.ofSeconds(90)).path("content").asText("");
    }

    private static Duration remaining(long deadline) {
        long nanos = deadline - System.nanoTime();
        if (nanos <= 0) throw new ApiException(HttpStatus.GATEWAY_TIMEOUT, "Trợ lý tra cứu quá lâu. Hãy thu hẹp kỳ hoặc chi nhánh.");
        return Duration.ofNanos(Math.min(nanos, Duration.ofSeconds(45).toNanos()));
    }

    private JsonNode call(List<Map<String, Object>> messages, boolean withTools, Duration timeout) {
        return call(messages, withTools, timeout, null);
    }

    private JsonNode call(List<Map<String, Object>> messages, boolean withTools, Duration timeout, BiConsumer<String, Object> events) {
        var config = properties.compatibleConfig();
        if (config == null || config.apiKey() == null || config.apiKey().isBlank())
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "Chưa cấu hình khóa API cho " + properties.providerName() + " ở backend.");
        try {
            Map<String, Object> body = new LinkedHashMap<>();
            body.put("model", config.model());
            body.put("messages", messages);
            if ("openai".equals(properties.providerName())) {
                body.put("max_completion_tokens", 4096);
                body.put("reasoning_effort", "none");
                body.put("store", false);
            } else if ("gemini".equals(properties.providerName())) {
                body.put("max_tokens", 4096);
                if (geminiReasoningEffort != null && !geminiReasoningEffort.isBlank())
                    body.put("reasoning_effort", geminiReasoningEffort.trim());
            } else {
                body.put("max_tokens", 4096);
                body.put("reasoning", Map.of("effort", reasoningEffort));
                body.put("provider", Map.of("sort", "latency"));
            }
            if (events != null) body.put("stream", true);
            if (withTools) body.put("tools", AssistantTools.SPECS.stream().map(AssistantTools.Spec::toOpenAi).toList());
            HttpRequest request = HttpRequest.newBuilder(URI.create(config.baseUrl().replaceAll("/+$", "") + "/chat/completions"))
                    .timeout(timeout)
                    .header("Authorization", "Bearer " + config.apiKey())
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(JSON.writeValueAsString(body))).build();
            long started = System.nanoTime();
            if (events != null) return stream(request, events, timeout);
            HttpResponse<String> response = HTTP.send(request, HttpResponse.BodyHandlers.ofString());
            log.info("AI provider={} status={} elapsedMs={} messages={}",
                    properties.providerName(), response.statusCode(), (System.nanoTime() - started) / 1_000_000, messages.size());
            if (response.statusCode() != 200) {
                rejectExhaustedCredit(response.body());
                String reason = switch (response.statusCode()) {
                    case 401, 403 -> "Khóa API không hợp lệ hoặc không có quyền truy cập model.";
                    case 402 -> "Nhà cung cấp AI yêu cầu bổ sung số dư.";
                    case 429 -> "Nhà cung cấp AI đang giới hạn lượt gọi hoặc hạn mức tài khoản. Vui lòng kiểm tra hạn mức API.";
                    case 404 -> "Model AI không khả dụng cho tài khoản này.";
                    default -> "Dịch vụ AI đang gặp lỗi (" + response.statusCode() + "). Vui lòng thử lại.";
                };
                throw new ApiException(response.statusCode() == 429 ? HttpStatus.TOO_MANY_REQUESTS : HttpStatus.BAD_GATEWAY, reason);
            }
            JsonNode root = JSON.readTree(response.body());
            JsonNode message = root.path("choices").path(0).path("message");
            if (!message.isObject() || root.has("error"))
                throw new ApiException(HttpStatus.BAD_GATEWAY, "Dịch vụ AI trả về phản hồi không hợp lệ.");
            return message;
        } catch (ApiException e) {
            throw e;
        } catch (UncheckedIOException e) {
            throw e; // Client disconnected: stop upstream and tool execution.
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new ApiException(HttpStatus.BAD_GATEWAY, "Đã ngắt kết nối trợ lý AI.");
        } catch (Exception e) {
            throw new ApiException(HttpStatus.BAD_GATEWAY, "Không kết nối được dịch vụ AI. Kiểm tra mạng và cấu hình backend.");
        }
    }

    private static final ScheduledExecutorService STREAM_TIMEOUTS = Executors.newSingleThreadScheduledExecutor(
            r -> { Thread t = new Thread(r, "ai-stream-timeout"); t.setDaemon(true); return t; });

    private static void rejectExhaustedCredit(String body) {
        try {
            var error = JSON.readTree(body).path("error");
            if ("credit_balance_exhausted".equals(error.path("code").asText())
                    || "insufficient_quota".equals(error.path("type").asText())
                    || "insufficient_quota".equals(error.path("code").asText())) {
                throw new ApiException(HttpStatus.TOO_MANY_REQUESTS,
                        "Tài khoản AI đã hết credit hoặc hạn mức API. Vui lòng bổ sung credit/kiểm tra Billing để tiếp tục chat. Các nút tra cứu nhanh vẫn dùng được.");
            }
        } catch (com.fasterxml.jackson.core.JsonProcessingException ignored) {}
    }

    private JsonNode stream(HttpRequest request, BiConsumer<String, Object> events, Duration timeout) throws Exception {
        long started = System.nanoTime();
        var response = HTTP.send(request, HttpResponse.BodyHandlers.ofInputStream());
        try (InputStream input = response.body()) {
            if (response.statusCode() != 200) rejectExhaustedCredit(new String(input.readNBytes(8192), StandardCharsets.UTF_8));
            if (response.statusCode() == 429) throw new ApiException(HttpStatus.TOO_MANY_REQUESTS,
                    "Nhà cung cấp AI đang giới hạn lượt gọi hoặc hạn mức tài khoản. Vui lòng kiểm tra hạn mức API.");
            if (response.statusCode() != 200) throw new ApiException(HttpStatus.BAD_GATEWAY,
                    "Dịch vụ AI chưa trả lời được (" + response.statusCode() + "). Vui lòng kiểm tra khóa và quyền truy cập model.");
            long left = timeout.toNanos() - (System.nanoTime() - started);
            var timer = STREAM_TIMEOUTS.schedule(() -> { try { input.close(); } catch (IOException ignored) {} },
                    Math.max(1, left), TimeUnit.NANOSECONDS);
            try {
                var message = JSON.createObjectNode().put("role", "assistant");
                StringBuilder content = new StringBuilder();
                Map<Integer, com.fasterxml.jackson.databind.node.ObjectNode> calls = new TreeMap<>();
                boolean completed = false;
                var reader = new BufferedReader(new InputStreamReader(input, StandardCharsets.UTF_8));
                for (String line; (line = reader.readLine()) != null;) {
                    if (!line.startsWith("data:")) continue;
                    String data = line.substring(5).trim();
                    if (data.equals("[DONE]")) { completed = true; break; }
                    if (data.isEmpty()) continue;
                    JsonNode chunk = JSON.readTree(data);
                    if (chunk.has("error")) throw new ApiException(HttpStatus.BAD_GATEWAY, "AI bị gián đoạn khi trả lời. Vui lòng thử lại.");
                    JsonNode choice = chunk.path("choices").path(0);
                    String finish = choice.path("finish_reason").asText("");
                    if ("length".equals(finish))
                        throw new ApiException(HttpStatus.BAD_GATEWAY, "Câu trả lời vượt giới hạn. Hãy hỏi trong phạm vi nhỏ hơn.");
                    // Gemini có thể không gửi "data: [DONE]": đoạn có finish_reason cũng là dấu kết thúc hợp lệ.
                    if (!finish.isEmpty() && !"null".equals(finish)) completed = true;
                    JsonNode delta = choice.path("delta");
                    String text = delta.path("content").asText("");
                    if (!text.isEmpty()) { content.append(text); events.accept("delta", text); }
                    for (JsonNode use : delta.path("tool_calls")) {
                        // Thiếu "index": lệnh có id mới là một lệnh mới, không có id là phần tiếp của lệnh trước.
                        int index = use.has("index") ? use.path("index").asInt()
                                : use.has("id") ? calls.size() : Math.max(0, calls.size() - 1);
                        if (index < 0 || index > 19) throw new IOException("Too many tools");
                        var call = calls.computeIfAbsent(index, i -> {
                            var node = JSON.createObjectNode().put("type", "function");
                            node.putObject("function").put("name", "").put("arguments", "");
                            return node;
                        });
                        if (use.has("id")) call.put("id", use.path("id").asText());
                        // Gemini 3 gắn thought_signature ở đây và báo lỗi 400 nếu lượt sau không gửi lại.
                        if (use.has("extra_content")) call.set("extra_content", use.get("extra_content"));
                        var fn = (com.fasterxml.jackson.databind.node.ObjectNode) call.path("function");
                        for (String field : List.of("name", "arguments"))
                            if (use.path("function").has(field)) fn.put(field, fn.path(field).asText() + use.path("function").path(field).asText());
                    }
                }
                if (!completed) throw new IOException("Incomplete stream");
                message.put("content", content.toString());
                if (!calls.isEmpty()) message.set("tool_calls", JSON.valueToTree(calls.values()));
                log.info("AI stream elapsedMs={} tools={}", (System.nanoTime() - started) / 1_000_000, calls.size());
                return message;
            } finally { timer.cancel(false); }
        }
    }
}
