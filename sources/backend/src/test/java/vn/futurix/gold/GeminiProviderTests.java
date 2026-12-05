package vn.futurix.gold;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;
import vn.futurix.gold.exceptions.ApiException;
import vn.futurix.gold.features.assistant.config.AiConfig;
import vn.futurix.gold.features.assistant.dtos.AssistantChat;
import vn.futurix.gold.features.assistant.services.AssistantTools;
import vn.futurix.gold.features.assistant.services.MarketResearchService;
import vn.futurix.gold.features.assistant.services.OpenAiCompatibleChatEngine;

import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class GeminiProviderTests {
    private static final ObjectMapper JSON = new ObjectMapper();
    private final AtomicReference<JsonNode> body = new AtomicReference<>();
    private final AtomicReference<String> auth = new AtomicReference<>();
    private final AtomicInteger calls = new AtomicInteger();
    private HttpServer server;

    /** Fake Gemini OpenAI-compatible endpoint answering one non-streamed "OK". */
    private String start() throws Exception {
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/chat/completions", exchange -> {
            calls.incrementAndGet();
            auth.set(exchange.getRequestHeaders().getFirst("Authorization"));
            body.set(JSON.readTree(exchange.getRequestBody()));
            byte[] bytes = "{\"choices\":[{\"message\":{\"role\":\"assistant\",\"content\":\"OK\"}}]}".getBytes(StandardCharsets.UTF_8);
            exchange.sendResponseHeaders(200, bytes.length);
            exchange.getResponseBody().write(bytes);
            exchange.close();
        });
        server.start();
        return "http://127.0.0.1:" + server.getAddress().getPort();
    }

    @AfterEach
    void stop() {
        if (server != null) server.stop(0);
    }

    private static AiConfig.Properties gemini(String provider, String url, String key) {
        return new AiConfig.Properties(provider, null, null, null, null,
                new AiConfig.OpenAiCompatible(url, key, "gemini-test"));
    }

    @Test
    void sendsGeminiParameters() throws Exception {
        var engine = new OpenAiCompatibleChatEngine(gemini("gemini", start(), "test-key"), mock(AssistantTools.class));
        assertEquals("OK", engine.complete("Hello"));
        assertEquals("Bearer test-key", auth.get());
        assertEquals("gemini-test", body.get().path("model").asText());
        assertEquals("low", body.get().path("reasoning_effort").asText());
        assertTrue(body.get().has("max_tokens"));
        assertFalse(body.get().has("store"));
        assertFalse(body.get().has("provider"));
        assertFalse(body.get().has("reasoning"));
        assertFalse(body.get().has("max_completion_tokens"));
    }

    @Test
    void omitsReasoningEffortWhenBlank() throws Exception {
        var engine = new OpenAiCompatibleChatEngine(gemini("gemini", start(), "test-key"), mock(AssistantTools.class));
        ReflectionTestUtils.setField(engine, "geminiReasoningEffort", "");
        assertEquals("OK", engine.complete("Hello"));
        assertFalse(body.get().has("reasoning_effort"));
    }

    @Test
    void providerNameIsCaseInsensitive() {
        var config = gemini(" GEMINI ", "http://127.0.0.1:1", "k");
        assertSame(config.gemini(), config.compatibleConfig());
    }

    @Test
    void streamCompletesOnFinishReasonWithoutDone() throws Exception {
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/chat/completions", exchange -> {
            exchange.getRequestBody().readAllBytes();
            exchange.sendResponseHeaders(200, 0);
            exchange.getResponseBody().write(("data: {\"choices\":[{\"delta\":{\"content\":\"O\"}}]}\n\n"
                    + "data: {\"choices\":[{\"delta\":{\"content\":\"K\"},\"finish_reason\":\"stop\"}]}\n\n").getBytes(StandardCharsets.UTF_8));
            exchange.close(); // Gemini: no [DONE] line.
        });
        server.start();
        var engine = new OpenAiCompatibleChatEngine(gemini("gemini", "http://127.0.0.1:" + server.getAddress().getPort(), "test-key"), mock(AssistantTools.class));
        var result = engine.chat(List.of(new AssistantChat.Turn("user", "Hello")), (event, data) -> {});
        assertEquals("OK", result.reply());
    }

    @Test
    void marketResearchUnavailableWithoutCallingGoogle() throws Exception {
        var research = new MarketResearchService(gemini("gemini", start(), "test-key")).research();
        assertEquals(false, research.get("available"));
        assertTrue(research.get("reason").toString().contains("Gemini"));
        assertEquals(0, calls.get());
    }

    /** First request streams {@code toolChunks} then finish_reason tool_calls; the second captures its body and answers "Done". */
    private OpenAiCompatibleChatEngine toolEngine(String toolChunks, AssistantTools tools) throws Exception {
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/chat/completions", exchange -> {
            var request = JSON.readTree(exchange.getRequestBody());
            String reply = calls.getAndIncrement() == 0
                    ? toolChunks + "data: {\"choices\":[{\"delta\":{},\"finish_reason\":\"tool_calls\"}]}\n\n"
                    : "data: {\"choices\":[{\"delta\":{\"content\":\"Done\"},\"finish_reason\":\"stop\"}]}\n\n";
            if (calls.get() == 2) body.set(request);
            exchange.sendResponseHeaders(200, 0);
            exchange.getResponseBody().write(reply.getBytes(StandardCharsets.UTF_8));
            exchange.close();
        });
        server.start();
        when(tools.run(anyString(), anyMap(), anyList())).thenReturn(new AssistantTools.Outcome("[]", false));
        return new OpenAiCompatibleChatEngine(gemini("gemini", "http://127.0.0.1:" + server.getAddress().getPort(), "test-key"), tools);
    }

    @Test
    void streamedToolCallKeepsThoughtSignature() throws Exception {
        var engine = toolEngine("data: {\"choices\":[{\"delta\":{\"tool_calls\":[{\"index\":0,\"id\":\"c1\",\"type\":\"function\","
                + "\"function\":{\"name\":\"list_branches\",\"arguments\":\"{}\"},"
                + "\"extra_content\":{\"google\":{\"thought_signature\":\"sig-1\"}}}]}}]}\n\n", mock(AssistantTools.class));
        assertEquals("Done", engine.chat(List.of(new AssistantChat.Turn("user", "Branches?")), (e, d) -> {}).reply());
        var replayed = body.get().path("messages").get(2).path("tool_calls").path(0);
        assertEquals("sig-1", replayed.path("extra_content").path("google").path("thought_signature").asText());
    }

    @Test
    void streamedToolCallsWithoutIndexStaySeparate() throws Exception {
        var tools = mock(AssistantTools.class);
        var engine = toolEngine("data: {\"choices\":[{\"delta\":{\"tool_calls\":["
                + "{\"id\":\"a\",\"type\":\"function\",\"function\":{\"name\":\"list_branches\",\"arguments\":\"{}\"}},"
                + "{\"id\":\"b\",\"type\":\"function\",\"function\":{\"name\":\"current_gold_prices\",\"arguments\":\"{}\"}}]}}]}\n\n", tools);
        assertEquals("Done", engine.chat(List.of(new AssistantChat.Turn("user", "Both?")), (e, d) -> {}).reply());
        verify(tools).run(eq("list_branches"), anyMap(), anyList());
        verify(tools).run(eq("current_gold_prices"), anyMap(), anyList());
    }

    @Test
    void rejectsMissingKeyWithoutCallingProvider() throws Exception {
        var engine = new OpenAiCompatibleChatEngine(gemini("gemini", start(), ""), mock(AssistantTools.class));
        var error = assertThrows(ApiException.class, () -> engine.complete("Hello"));
        assertTrue(error.getMessage().contains("gemini"));
        assertEquals(0, calls.get());
    }
}
