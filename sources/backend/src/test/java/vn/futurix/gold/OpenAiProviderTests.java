package vn.futurix.gold;

import com.sun.net.httpserver.HttpServer;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import vn.futurix.gold.features.assistant.config.AiConfig;
import vn.futurix.gold.features.assistant.services.*;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class OpenAiProviderTests {
    @Test void usesOpenAiParametersAndResponsesCitations() throws Exception {
        var json = new ObjectMapper();
        var server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/chat/completions", exchange -> {
            var body = json.readTree(exchange.getRequestBody());
            assertEquals("gpt-6-luna", body.path("model").asText());
            assertEquals("none", body.path("reasoning_effort").asText());
            assertTrue(body.has("max_completion_tokens"));
            assertFalse(body.has("provider"));
            assertFalse(body.has("reasoning"));
            assertFalse(body.path("store").asBoolean());
            byte[] bytes = "{\"choices\":[{\"message\":{\"role\":\"assistant\",\"content\":\"OK\"}}]}".getBytes(StandardCharsets.UTF_8);
            exchange.sendResponseHeaders(200, bytes.length); exchange.getResponseBody().write(bytes); exchange.close();
        });
        server.createContext("/responses", exchange -> {
            var body = json.readTree(exchange.getRequestBody());
            assertEquals("web_search", body.path("tools").path(0).path("type").asText());
            assertEquals(1, body.path("max_tool_calls").asInt());
            assertFalse(body.has("messages"));
            byte[] bytes = "{\"status\":\"completed\",\"output\":[{\"type\":\"message\",\"content\":[{\"type\":\"output_text\",\"text\":\"Market\",\"annotations\":[{\"type\":\"url_citation\",\"url\":\"https://gold.org/research\",\"title\":\"Gold\"}]}]}]}".getBytes(StandardCharsets.UTF_8);
            exchange.sendResponseHeaders(200, bytes.length); exchange.getResponseBody().write(bytes); exchange.close();
        });
        server.start();
        try {
            var config = new AiConfig.Properties("openai", null, null, null,
                    new AiConfig.OpenAiCompatible("http://127.0.0.1:" + server.getAddress().getPort(), "test", "gpt-6-luna"), null);
            assertEquals("OK", new OpenAiCompatibleChatEngine(config, mock(AssistantTools.class)).complete("Hello"));
            var research = new MarketResearchService(config).research();
            assertEquals(true, research.get("available"));
            assertTrue(research.get("summary").toString().contains("Market"));
        } finally { server.stop(0); }
    }
}
