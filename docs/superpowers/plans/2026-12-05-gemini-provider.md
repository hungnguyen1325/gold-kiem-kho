# Gemini Provider (MVP) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let the AI assistant run on Gemini (`AI_PROVIDER=gemini`) through Google's OpenAI-compatible endpoint, reusing the existing engine.

**Architecture:** Add a third OpenAI-compatible provider `gemini` beside `openai` / `openrouter` in `AiConfig` and `OpenAiCompatibleChatEngine`. Only the request body differs per provider. Market research reports "unavailable" for Gemini. Streaming accepts a final `finish_reason` as completion, since Google's docs do not confirm a `data: [DONE]` terminator.

**Tech Stack:** Java 25, Spring Boot 4.2, `java.net.http.HttpClient`, Jackson 2, JUnit 5 + `com.sun.net.httpserver.HttpServer` fakes (same style as `OpenAiProviderTests`).

**Spec:** `E:\obsidian\Gold Kiem Kho\kien-truc\Trợ lý AI - nhà cung cấp Gemini (MVP).md`

All paths below are relative to `sources/backend/` unless they start with `sources/` or a drive letter. Run Gradle from `sources/backend`.

## Global Constraints

- Default base URL: `https://generativelanguage.googleapis.com/v1beta/openai` (engine appends `/chat/completions`).
- Auth header: `Authorization: Bearer <GEMINI_API_KEY>`.
- Env vars: `GEMINI_API_KEY`, `GEMINI_MODEL` (no default in yaml; required), `GEMINI_BASE_URL`, `GEMINI_REASONING_EFFORT` (default `low`; blank = do not send the field).
- Model chosen by the user for the MVP: `gemini-3.5-flash-lite` — goes in `.env.example` as the example value, with a note to confirm the exact ID in AI Studio.
- Gemini request body must NOT contain `store`, `provider`, `reasoning`, `max_completion_tokens`, nor `reasoning_effort: "none"`.
- Existing `openai` / `openrouter` request bodies stay byte-for-byte as today (existing tests must keep passing unchanged except for the constructor arity).
- No new dependencies. Do not edit the user's `.env`. Do not commit unless the user asks (the working tree holds unrelated uncommitted work).
- User-facing messages in Vietnamese.

## Review Focus

1. **Gemini stream ends without `data: [DONE]`** → the answer must still complete when the last chunk carried a `finish_reason`; a stream cut off with no `finish_reason` must still fail (existing `rejectsInterruptedStreamInsteadOfReturningPartialSuccess`). Pinned in Task 2.
2. **`GEMINI_API_KEY` empty** → "Chưa cấu hình khóa API cho gemini ở backend." (503), no HTTP call. Pinned in Task 1.
3. **`AI_PROVIDER=GEMINI` (upper case / spaces)** → treated as `gemini` (existing `providerName()` lower-cases and trims). Pinned in Task 1.
4. **Assistant asks for `market_context` under Gemini** → `available: false` with a reason, no HTTP call to Google. Pinned in Task 3.
5. **`GEMINI_REASONING_EFFORT` blank** → field omitted, not sent as `""`. Pinned in Task 1.

---

### Task 1: `gemini` provider config and request body

**Files:**
- Modify: `src/main/java/vn/futurix/gold/features/assistant/config/AiConfig.java`
- Modify: `src/main/java/vn/futurix/gold/features/assistant/services/OpenAiCompatibleChatEngine.java` (`call(...)` body-building block, `compatibleConfig` use)
- Modify: `src/main/resources/application.yaml` (`app.ai` block)
- Modify (constructor arity only): `src/test/java/vn/futurix/gold/OpenAiProviderTests.java`, `OpenRouterTests.java`, `MarketResearchTests.java`
- Create: `src/test/java/vn/futurix/gold/GeminiProviderTests.java`

**Interfaces:**
- Produces: `AiConfig.Properties(String provider, OpenAiCompatible openrouter, Ollama ollama, String sttUrl, DailyReport dailyReport, OpenAiCompatible openai, OpenAiCompatible gemini)` — `gemini` appended last.
- Produces: `compatibleConfig()` returns `openai` for `openai`, `gemini` for `gemini`, otherwise `openrouter`.
- Produces: engine field `@Value("${app.ai.gemini.reasoning-effort:low}") String geminiReasoningEffort = "low";` plus package-private setter `void geminiReasoningEffort(String value)` for tests.

- [ ] **Step 1: Write the failing tests** in `GeminiProviderTests`, using a fake `HttpServer` on `/chat/completions` that records the request and returns `{"choices":[{"message":{"role":"assistant","content":"OK"}}]}`.

```java
@Test void sendsGeminiParameters() // provider "gemini", key "test-key", model "gemini-test"
    // assertEquals("Bearer test-key", exchange.getRequestHeaders().getFirst("Authorization"));
    // assertEquals("gemini-test", body.path("model").asText());
    // assertEquals("low", body.path("reasoning_effort").asText());
    // assertTrue(body.has("max_tokens"));
    // assertFalse(body.has("store")); assertFalse(body.has("provider"));
    // assertFalse(body.has("reasoning")); assertFalse(body.has("max_completion_tokens"));
    // assertEquals("OK", engine.complete("Hello"));

@Test void omitsReasoningEffortWhenBlank() // engine.geminiReasoningEffort(""); assertFalse(body.has("reasoning_effort"))

@Test void providerNameIsCaseInsensitive() // new Properties(" GEMINI ", ...).compatibleConfig() == the gemini record

@Test void rejectsMissingKeyWithoutCallingProvider() // gemini key "" → ApiException, message contains "gemini", server call count 0
```

- [ ] **Step 2: Run to verify failure**

Run: `./gradlew.bat test --tests "vn.futurix.gold.GeminiProviderTests"`
Expected: compile FAIL (7-arg `Properties` constructor does not exist).

- [ ] **Step 3: Implement**
  - `AiConfig.Properties`: append `OpenAiCompatible gemini`; `compatibleConfig()` per Interfaces; update the provider comment to `openai (mặc định) | openrouter | gemini`.
  - Engine `call(...)`: add a `gemini` branch → `max_tokens` 4096, `reasoning_effort` = `geminiReasoningEffort` only if not blank; nothing else provider-specific. `openai` and `openrouter` branches unchanged.
  - `application.yaml` under `app.ai`, after `openai:`:
    ```yaml
    gemini:
      base-url: ${GEMINI_BASE_URL:https://generativelanguage.googleapis.com/v1beta/openai}
      api-key: ${GEMINI_API_KEY:}
      model: ${GEMINI_MODEL:}
      reasoning-effort: ${GEMINI_REASONING_EFFORT:low}
    ```
    and change the `provider` comment to `# openai | openrouter | gemini`.
  - Existing tests: append `, null` to every `new AiConfig.Properties(...)` call (4 places).

- [ ] **Step 4: Run to verify pass**

Run: `./gradlew.bat test --tests "vn.futurix.gold.GeminiProviderTests" --tests "vn.futurix.gold.OpenAiProviderTests" --tests "vn.futurix.gold.OpenRouterTests" --tests "vn.futurix.gold.MarketResearchTests"`
Expected: BUILD SUCCESSFUL, all pass.

---

### Task 2: Stream completes on `finish_reason` without `[DONE]`

**Files:**
- Modify: `src/main/java/vn/futurix/gold/features/assistant/services/OpenAiCompatibleChatEngine.java` (`stream(...)`)
- Test: `src/test/java/vn/futurix/gold/GeminiProviderTests.java`

**Interfaces:**
- Consumes: Task 1 constructor and `gemini` provider.

- [ ] **Step 1: Write the failing test**

```java
@Test void streamCompletesOnFinishReasonWithoutDone()
    // fake server streams:
    //   data: {"choices":[{"delta":{"content":"O"}}]}\n\n
    //   data: {"choices":[{"delta":{"content":"K"},"finish_reason":"stop"}]}\n\n
    // then closes (no [DONE])
    // var result = engine.chat(List.of(new AssistantChat.Turn("user", "Hello")), (e, d) -> {});
    // assertEquals("OK", result.reply());
```

- [ ] **Step 2: Run to verify failure**

Run: `./gradlew.bat test --tests "vn.futurix.gold.GeminiProviderTests.streamCompletesOnFinishReasonWithoutDone"`
Expected: FAIL with `ApiException` (stream treated as incomplete).

- [ ] **Step 3: Implement** in `stream(...)`: set `completed = true` when a chunk's `choices[0].finish_reason` is a non-null, non-empty text other than `length` (`length` keeps throwing as today); keep reading until EOF or `[DONE]`. No other behavior change.

- [ ] **Step 4: Run to verify pass, including the interrupted-stream guard**

Run: `./gradlew.bat test --tests "vn.futurix.gold.GeminiProviderTests" --tests "vn.futurix.gold.OpenRouterTests"`
Expected: PASS, including `rejectsInterruptedStreamInsteadOfReturningPartialSuccess`.

---

### Task 3: Market research unavailable under Gemini

**Files:**
- Modify: `src/main/java/vn/futurix/gold/features/assistant/services/MarketResearchService.java` (`research()`, first lines)
- Test: `src/test/java/vn/futurix/gold/GeminiProviderTests.java`

- [ ] **Step 1: Write the failing test**

```java
@Test void marketResearchUnavailableWithoutCallingGoogle()
    // config provider "gemini" pointing at a fake server that counts calls
    // var r = new MarketResearchService(config).research();
    // assertEquals(false, r.get("available"));
    // assertTrue(r.get("reason").toString().contains("Gemini"));
    // assertEquals(0, calls.get());
```

- [ ] **Step 2: Run to verify failure**

Run: `./gradlew.bat test --tests "vn.futurix.gold.GeminiProviderTests.marketResearchUnavailableWithoutCallingGoogle"`
Expected: FAIL (a request is sent / `available` is not false for the expected reason).

- [ ] **Step 3: Implement**: at the top of `research()`, when `config.providerName()` is `gemini`, return `Map.of("available", false, "reason", "Tra cứu thị trường trên mạng chưa hỗ trợ khi dùng Gemini. Chỉ phân tích dữ liệu trong phần mềm và nói rõ giới hạn.")`.

- [ ] **Step 4: Run to verify pass**

Run: `./gradlew.bat test --tests "vn.futurix.gold.GeminiProviderTests" --tests "vn.futurix.gold.MarketResearchTests" --tests "vn.futurix.gold.OpenAiProviderTests"`
Expected: PASS.

---

### Task 4: `.env.example`, full verification, knowledge base

**Files:**
- Restore + modify: `sources/backend/.env.example`
- Modify: `E:\obsidian\Gold Kiem Kho\kien-truc\Trợ lý AI.md`, `E:\obsidian\Gold Kiem Kho\kien-truc\Cấu hình môi trường.md`, `E:\obsidian\Gold Kiem Kho\Nhật ký knowledge base.md`

- [ ] **Step 1: Restore** `git checkout HEAD -- sources/backend/.env.example` (run from repo root), then append an AI block: `AI_PROVIDER=gemini`, `GEMINI_API_KEY=`, `GEMINI_MODEL=`, `GEMINI_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai`, `GEMINI_REASONING_EFFORT=low`, the existing `OPENAI_*` / `OPENROUTER_*` keys, `STT_URL=`, `DAILY_REPORT_*`, `MAIL_*` — values empty or the defaults from `application.yaml`, comments in Vietnamese, one line noting demo data is sent to Google.

- [ ] **Step 2: Full backend test run**

Run: `./gradlew.bat test`
Expected: BUILD SUCCESSFUL. If unrelated tests fail (e.g. need a database), report them separately and confirm the AI tests pass.

- [ ] **Step 3: Update KB**: in `Trợ lý AI.md` list `gemini` as a provider (env vars, no web market research, stream rule); in `Cấu hình môi trường.md` add the `GEMINI_*` variables; set the Gemini design page `status` to `đã triển khai`; add a log line.

- [ ] **Step 4: Manual smoke (needs the user's key)**: user sets `AI_PROVIDER=gemini`, `GEMINI_API_KEY`, `GEMINI_MODEL` in `.env`, restarts `bootRun`, asks "Doanh thu tháng này?" in the Assistant tab. Expected: a streamed answer with figures, no error.
