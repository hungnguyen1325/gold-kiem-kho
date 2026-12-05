package vn.futurix.gold;

import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.Test;
import vn.futurix.gold.features.assistant.config.AiConfig;
import vn.futurix.gold.features.assistant.services.MarketResearchService;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.atomic.AtomicInteger;
import static org.junit.jupiter.api.Assertions.*;

class MarketResearchTests {
    private AiConfig.Properties config(int port) {
        return new AiConfig.Properties("openrouter", new AiConfig.OpenAiCompatible("http://127.0.0.1:" + port, "test", "test-model"), null, null, null, null);
    }
    @Test void requiresCitationsAndCachesOnlyPublicResearch() throws Exception {
        var server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        var calls = new AtomicInteger();
        server.createContext("/chat/completions", exchange -> {
            calls.incrementAndGet();
            String body = new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8);
            assertTrue(body.contains("openrouter:web_search"));
            assertTrue(body.contains("max_uses"));
            byte[] result = "{\"choices\":[{\"message\":{\"content\":\"Market facts\",\"annotations\":[{\"url_citation\":{\"url\":\"https://gold.org/research\",\"title\":\"Research\"}}]}}]}".getBytes(StandardCharsets.UTF_8);
            exchange.sendResponseHeaders(200, result.length);
            exchange.getResponseBody().write(result); exchange.close();
        });
        server.start();
        try {
            var service = new MarketResearchService(config(server.getAddress().getPort()));
            var result = service.research();
            assertEquals(true, result.get("available"));
            assertNotNull(result.get("retrieved_at"));
            assertEquals(result, service.research());
            assertEquals(1, calls.get());
        } finally { server.stop(0); }
    }

    @Test void rejectsUncitedAnswerAndExplainsMissingSearchCredit() throws Exception {
        var server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        var count = new AtomicInteger();
        server.createContext("/chat/completions", exchange -> {
            exchange.getRequestBody().readAllBytes();
            byte[] result = "{\"choices\":[{\"message\":{\"content\":\"Unsupported price\"}}]}".getBytes(StandardCharsets.UTF_8);
            exchange.sendResponseHeaders(count.getAndIncrement() == 0 ? 200 : 402, result.length);
            exchange.getResponseBody().write(result); exchange.close();
        });
        server.start();
        try {
            var service = new MarketResearchService(config(server.getAddress().getPort()));
            assertEquals(false, service.research().get("available"));
            var unavailable = service.research();
            assertEquals(false, unavailable.get("available"));
            assertTrue(unavailable.get("reason").toString().contains("số dư"));
        } finally { server.stop(0); }
    }
}
