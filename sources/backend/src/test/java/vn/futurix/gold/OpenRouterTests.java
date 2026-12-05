package vn.futurix.gold;

import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.Test;
import vn.futurix.gold.features.assistant.config.AiConfig;
import vn.futurix.gold.features.assistant.dtos.AssistantChat;
import vn.futurix.gold.features.assistant.services.AssistantTools;
import vn.futurix.gold.features.assistant.services.OpenAiCompatibleChatEngine;
import vn.futurix.gold.exceptions.ApiException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import java.util.concurrent.atomic.AtomicInteger;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class OpenRouterTests {
    @Test void rejectsInterruptedStreamInsteadOfReturningPartialSuccess() throws Exception {
        var server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/chat/completions", exchange -> {
            exchange.getRequestBody().readAllBytes();
            exchange.sendResponseHeaders(200, 0);
            exchange.getResponseBody().write("data: {\"choices\":[{\"delta\":{\"content\":\"Partial\"}}]}\n\n".getBytes(StandardCharsets.UTF_8));
            exchange.close(); // Deliberately omit [DONE].
        });
        server.start();
        try {
            var engine = new OpenAiCompatibleChatEngine(properties("http://127.0.0.1:" + server.getAddress().getPort()), mock(AssistantTools.class));
            assertThrows(ApiException.class, () -> engine.chat(List.of(new AssistantChat.Turn("user", "Hello")), (event, data) -> {}));
        } finally { server.stop(0); }
    }

    @Test void streamsTextBeforeCompletionAndAssemblesToolArguments() throws Exception {
        var server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        var count = new AtomicInteger();
        var received = new java.util.concurrent.CountDownLatch(1);
        var acknowledged = new java.util.concurrent.atomic.AtomicBoolean();
        server.createContext("/chat/completions", exchange -> {
            exchange.getRequestBody().readAllBytes();
            exchange.getResponseHeaders().set("Content-Type", "text/event-stream");
            exchange.sendResponseHeaders(200, 0);
            try {
                if (count.getAndIncrement() == 0) {
                    exchange.getResponseBody().write(("data: {\"choices\":[{\"delta\":{\"tool_calls\":[{\"index\":0,\"id\":\"t1\",\"function\":{\"name\":\"list_branches\",\"arguments\":\"{\"}}]}}]}\n\n"
                            + "data: {\"choices\":[{\"delta\":{\"tool_calls\":[{\"index\":0,\"function\":{\"arguments\":\"}\"}}]}}]}\n\n").getBytes(StandardCharsets.UTF_8));
                } else {
                    exchange.getResponseBody().write("data: {\"choices\":[{\"delta\":{\"content\":\"Kết quả\"}}]}\n\n".getBytes(StandardCharsets.UTF_8));
                    exchange.getResponseBody().flush();
                    acknowledged.set(received.await(3, java.util.concurrent.TimeUnit.SECONDS));
                    exchange.getResponseBody().write("data: {\"choices\":[{\"delta\":{\"content\":\": 0\"}}]}\n\n".getBytes(StandardCharsets.UTF_8));
                }
                exchange.getResponseBody().write("data: [DONE]\n\n".getBytes(StandardCharsets.UTF_8));
            } catch (InterruptedException e) { Thread.currentThread().interrupt(); }
            finally { exchange.close(); }
        });
        server.start();
        try {
            var tools = mock(AssistantTools.class);
            when(tools.run(eq("list_branches"), eq(Map.of()), anyList())).thenReturn(new AssistantTools.Outcome("[]", false));
            var engine = new OpenAiCompatibleChatEngine(properties("http://127.0.0.1:" + server.getAddress().getPort()), tools);
            StringBuilder live = new StringBuilder();
            var result = engine.chat(List.of(new AssistantChat.Turn("user", "Branches?")), (event, data) -> {
                if (event.equals("delta")) { live.append(data); received.countDown(); }
            });
            assertEquals("Kết quả: 0", result.reply());
            assertEquals(result.reply(), live.toString());
            assertTrue(acknowledged.get(), "Text must reach the caller before upstream finishes");
            verify(tools).run(eq("list_branches"), eq(Map.of()), anyList());
        } finally { server.stop(0); }
    }

    private AiConfig.Properties properties(String url) {
        return new AiConfig.Properties("openrouter", new AiConfig.OpenAiCompatible(url, "test-key", "test-model"), null, null, null, null);
    }

    @Test void reusesRepeatedReadOnlyToolAndForcesFinalAnswer() throws Exception {
        var server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        var calls = new AtomicInteger();
        server.createContext("/chat/completions", exchange -> {
            String request = new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8);
            assertEquals("Bearer test-key", exchange.getRequestHeaders().getFirst("Authorization"));
            assertTrue(request.contains("test-model"));
            assertTrue(request.contains("\"effort\":\"none\""));
            assertTrue(request.contains("\"sort\":\"latency\""));
            int step = calls.getAndIncrement();
            if (step == 1) assertTrue(request.contains("tool_call_id"));
            if (step == 2) assertFalse(request.contains("\"tools\":"));
            String response = step < 2
                    ? "{\"choices\":[{\"message\":{\"role\":\"assistant\",\"content\":null,\"tool_calls\":[{\"id\":\"call1\",\"type\":\"function\",\"function\":{\"name\":\"list_branches\",\"arguments\":\"{}\"}}]}}]}"
                    : "{\"choices\":[{\"message\":{\"role\":\"assistant\",\"content\":\"Done\"}}]}";
            byte[] bytes = response.getBytes(StandardCharsets.UTF_8);
            exchange.sendResponseHeaders(200, bytes.length);
            exchange.getResponseBody().write(bytes);
            exchange.close();
        });
        server.start();
        try {
            var tools = mock(AssistantTools.class);
            when(tools.run(eq("list_branches"), eq(Map.of()), anyList())).thenReturn(new AssistantTools.Outcome("[]", false));
            var engine = new OpenAiCompatibleChatEngine(properties("http://127.0.0.1:" + server.getAddress().getPort()), tools);
            assertEquals("Done", engine.chat(List.of(new AssistantChat.Turn("user", "Branches?"))).reply());
            assertEquals(3, calls.get());
            verify(tools).run(eq("list_branches"), eq(Map.of()), anyList());
        } finally { server.stop(0); }
    }

    @Test void rejectsMissingKeyWithoutCallingProvider() {
        var config = new AiConfig.Properties("openrouter", new AiConfig.OpenAiCompatible("http://127.0.0.1:1", "", "test"), null, null, null, null);
        var engine = new OpenAiCompatibleChatEngine(config, mock(AssistantTools.class));
        assertThrows(ApiException.class, () -> engine.complete("Hello"));
    }
}
