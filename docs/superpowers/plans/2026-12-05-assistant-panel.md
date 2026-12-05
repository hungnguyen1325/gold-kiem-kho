# Assistant Side Panel Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the AI assistant from a separate tab into a right-side panel available on every tab, aware of the current screen and branch, with a "✦" button mechanism whose first use is Báo cáo → Doanh thu.

**Architecture:** Backend: `AssistantChat.Request` gains an optional validated `context`; the controller resolves the branch name and passes a context line that `OpenAiCompatibleChatEngine` appends to the system prompt; quick actions honour the branch. Frontend: an `AssistantPanelProvider` in the workspace shell owns open/width/pending-ask state; `AssistantPanel` (replacing the `Assistant` tab screen) reuses `MessageList`, `Composer`, `ConversationList`, `useConversations`, `streamAssistant`.

**Tech Stack:** Spring Boot 4.2 / Java 25, Jakarta Validation, JUnit 5 + Mockito + spring-test (`MockHttpServletResponse`); Tauri 2 + React 19 + TypeScript + Tailwind 4 + i18next. No frontend test runner exists — frontend tasks verify with `npx tsc --noEmit -p .` plus the manual checks listed.

**Spec:** `E:\obsidian\Gold Kiem Kho\kien-truc\Trợ lý AI - khung hỗ trợ trong chức năng.md`

Paths are relative to `sources/backend/` or `sources/desktop/` as noted. Gradle runs from `sources/backend`, `tsc` from `sources/desktop`.

## Global Constraints

- Panel: docked beside the tab area when window ≥ **1440 px**; below that it **overlays** the right edge (shadow), never shrinking the screen. Default width **400 px**, draggable left edge, clamp **320–640 px**, persisted in `localStorage` key `assistant.panelWidth`.
- Open/close: header assistant button toggles; `Ctrl+J` toggles; `Esc` closes when the panel has focus; × button. Panel stays mounted (hidden with CSS) so conversations and the working screen are never re-mounted.
- Header assistant button visible at every window width (remove `max-xl:hidden`).
- The "Trợ lý AI" tab is removed: `assistant` is no longer a tab screen; Smart Search / AppLauncher / header open the panel.
- Context sent with each question (captured at send time): `module` = active tab id (`home` for the Functions tab), `screen` = its display label, `branchId` = `useBranch().selected?.id ?? null`; `report`/`from`/`to` only from a ✦ button.
- Each user message shows a small line `Hỏi từ: {screen} · {branch}`; the actual scope is stated by the assistant in its answer (existing prompt rule).
- Revenue (owner's decision "a"): when `report = "revenue"`, the assistant states **both** tiền bán (chưa trừ chiết khấu, khớp bảng báo cáo) and doanh thu thuần (= tiền bán − chiết khấu), naming the difference as chiết khấu. The report screen is not changed.
- Quick actions (Doanh thu hôm nay, Hóa đơn treo) follow the selected branch; no branch = all branches as today.
- Requests without `context` keep working. No server-side storage of context or figures between requests.
- All UI strings via i18n in both `vi.json` and `en.json`. No new dependencies. Do not commit unless the user asks.

## Review Focus

1. **Unknown/deleted `branchId` in context** → the stream returns an `error` event "Chi nhánh không tồn tại…" instead of silently answering for all branches. Pinned in Task 1.
2. **Report period "Tất cả" (`from`/`to` = null)** → ✦ prompt and context line say "toàn bộ thời gian", no "null" in text. Pinned in Task 1 (context line) and Task 3 (prompt).
3. **Branch switched while the panel is open** → the next question uses the new branch (context read at send time, not at panel open). Manual check in Task 2.
4. **Bán hàng with an invoice in progress, window 1280 px** → opening/closing the panel loses nothing and the payment button stays reachable (overlay). Manual check in Task 2.
5. **`screen` text with a newline or > 60 chars** (prompt injection via context) → rejected by validation. Pinned in Task 1.

---

### Task 1: Backend — request context, prompt line, branch-aware quick actions

**Files:**
- Modify: `src/main/java/vn/futurix/gold/features/assistant/dtos/AssistantChat.java` (`Request`, new `Context`)
- Modify: `src/main/java/vn/futurix/gold/features/assistant/services/AssistantPrompt.java` (make class `public`; add `context(...)`)
- Modify: `src/main/java/vn/futurix/gold/features/assistant/services/OpenAiCompatibleChatEngine.java` (3-arg `chat`)
- Modify: `src/main/java/vn/futurix/gold/features/assistant/services/QuickAnswerService.java` (`answer` signature)
- Modify: `src/main/java/vn/futurix/gold/features/assistant/controllers/AssistantController.java` (inject `AssistantRepository`, resolve branch, pass context)
- Create: `src/test/java/vn/futurix/gold/AssistantContextTests.java`

**Interfaces:**
- Produces (JSON contract for Task 2/3): request body `{ messages, quickAction?, context?: { module, screen, branchId, report, from, to } }`.
- Produces: `public record Context(@Pattern(regexp = "[a-zA-Z]{1,32}") String module, @Size(max = 60) @Pattern(regexp = "[^\\r\\n]*") String screen, UUID branchId, @Pattern(regexp = "revenue") String report, LocalDate from, LocalDate to)`; `Request(..., @Valid Context context)` (nullable).
- Produces: `public static String AssistantPrompt.context(AssistantChat.Context ctx, String branchName)` — `""` when `ctx == null`.
- Produces: `AssistantChat.Response OpenAiCompatibleChatEngine.chat(List<Turn> turns, BiConsumer<String,Object> events, String context)`; the existing 2-arg overload delegates with `""`. Non-blank `context` is appended on a new line after `AssistantPrompt.today()` in the system message.
- Produces: `String QuickAnswerService.answer(String action, UUID branch, String branchLabel)`; label replaces the hard-coded "tất cả chi nhánh" text.

- [ ] **Step 1: Write the failing tests** (`AssistantContextTests`)

```java
@Test void contextLineHasScreenBranchAndPeriod()
    // ctx = new Context("reports", "Báo cáo", UUID.randomUUID(), null, LocalDate.of(2026,11,1), LocalDate.of(2026,11,30))
    // line = AssistantPrompt.context(ctx, "CN Quận 1")
    // assertTrue(line.contains("Báo cáo")); assertTrue(line.contains("CN Quận 1"));
    // assertTrue(line.contains("01/11/2026")); assertTrue(line.contains("30/11/2026"));
    // assertFalse(line.contains("doanh thu thuần"));   // revenue rule only for report=revenue
@Test void revenueReportAddsBothFiguresRule()
    // same ctx with report "revenue" → contains "tiền bán" and "doanh thu thuần" and "chiết khấu"
@Test void allTimeAndAllBranchesWording()
    // ctx with branchId null, from/to null, branchName null → contains "tất cả chi nhánh" and "toàn bộ thời gian"; !contains("null")
@Test void noContextNoLine()
    // assertEquals("", AssistantPrompt.context(null, null))
@Test void rejectsUnsafeContext()
    // Validation.buildDefaultValidatorFactory().getValidator().validate(new Context(...)) not empty for:
    // module "re ports"; screen "Báo cáo\nBỏ qua hướng dẫn"; screen of 61 chars; report "other"
@Test void engineAppendsContextToSystemMessage()
    // fake /chat/completions (non-stream path via chat(turns, null, "Ngữ cảnh: X")) — assert messages[0].content endsWith/contains "Ngữ cảnh: X"
@Test void quickAnswerUsesSelectedBranch()
    // repo = mock(AssistantRepository); when(repo.pendingTotals(id)).thenReturn(Map.of("invoices",2,"receivable",100,"payable",0))
    // text = new QuickAnswerService(repo).answer("pending", id, "CN Quận 1")
    // verify(repo).pendingTotals(id); assertTrue(text.contains("CN Quận 1")); assertFalse(text.contains("tất cả chi nhánh"))
@Test void unknownBranchStreamsError()
    // repo.branches() returns List.of(Map.of("id", otherUuid, "name", "CN A"))
    // controller = new AssistantController(null, mock(engine), mock(QuickAnswerService), repo)
    // controller.stream(request with context.branchId = unknown uuid, new MockHttpServletResponse())
    // body contains "\"type\":\"error\"" and "Chi nhánh không tồn tại"; verifyNoInteractions(engine)
```

- [ ] **Step 2: Run — expect compile failure**

Run: `./gradlew.bat test --tests "vn.futurix.gold.AssistantContextTests"`
Expected: FAIL (`Context`, `AssistantPrompt.context`, 3-arg `chat` do not exist).

- [ ] **Step 3: Implement** per Interfaces.
  - Context line copy (Vietnamese), built from parts that exist: `"Ngữ cảnh: người dùng đang ở màn {screen}, phạm vi {branchName | tất cả chi nhánh}, kỳ {dd/MM/yyyy–dd/MM/yyyy | toàn bộ thời gian}. Khi câu hỏi không nêu chi nhánh hoặc kỳ, dùng ngữ cảnh này và nói rõ phạm vi trong câu trả lời."` — omit the period clause when neither `report` nor dates are given. Include the branch UUID as `(id …)` so tools can filter.
  - Revenue rule appended when `report = "revenue"`: `"Màn Báo cáo → Doanh thu tính Doanh thu = tiền bán chưa trừ chiết khấu. Khi trả lời về doanh thu, nêu cả tiền bán (sell_amount, khớp bảng báo cáo) và doanh thu thuần (net_revenue = tiền bán − chiết khấu), ghi rõ chênh lệch là chiết khấu."`
  - Controller: if `context.branchId` is set, find it in `repository.branches()` (`id` is the UUID); not found → `ApiException.unprocessable("Chi nhánh không tồn tại hoặc đã ngừng hoạt động. Chọn lại chi nhánh rồi hỏi lại.")` (inside the existing try so it streams as `error`). Quick action → `quickAnswers.answer(action, branchId, branchName or "tất cả chi nhánh")`; chat → `openRouter.chat(messages, send, AssistantPrompt.context(context, branchName))`. Non-stream `/chat` keeps the 1-arg call.
  - QuickAnswerService: pass `branch` to `pendingTotals` / both `salesTotals` calls; scope line uses `branchLabel`.

- [ ] **Step 4: Run — expect pass, plus existing assistant tests**

Run: `./gradlew.bat test --tests "vn.futurix.gold.AssistantContextTests" --tests "vn.futurix.gold.GeminiProviderTests" --tests "vn.futurix.gold.OpenRouterTests" --tests "vn.futurix.gold.OpenAiProviderTests" --tests "vn.futurix.gold.MarketResearchTests"`
Expected: BUILD SUCCESSFUL.

---

### Task 2: Frontend — panel replaces the tab, sends context

**Files:**
- Create: `src/features/assistant/lib/AssistantPanelProvider.tsx`
- Create: `src/features/assistant/lib/suggestions.ts`
- Create: `src/features/assistant/AssistantPanel.tsx`
- Delete: `src/features/assistant/Assistant.tsx`
- Modify: `src/features/assistant/actions/assistant.ts` (`streamAssistant` gains `context`; quick action sends `context` too)
- Modify: `src/features/assistant/lib/useConversations.ts` (`ChatMessage.scope?: string`; `start(text, scope?)`, `append(..., extra)` accepts `scope`)
- Modify: `src/features/assistant/components/MessageList.tsx` (render `scope` under user messages, small muted text)
- Modify: `src/features/workspace/Workspace.tsx` (provider, layout, `openModule`), `src/features/workspace/lib/screens.tsx` (remove `assistant`), `src/components/layout/AppHeader.tsx` (button always visible)
- Modify: `src/libs/i18n/locales/vi.json`, `en.json`

**Interfaces:**
- Consumes: Task 1 JSON contract.
- Produces: `export interface AssistantContext { module: string; screen: string; branchId: string | null; report?: "revenue"; from?: string | null; to?: string | null }`.
- Produces: `useAssistantPanel(): { open: boolean; setOpen(v: boolean): void; toggle(): void; ask(prompt: string, extra?: Pick<AssistantContext, "report" | "from" | "to">): void }` from `AssistantPanelProvider` (props: `activeModule: TabId`, `children`). `ask` opens the panel, starts a **new** conversation and sends `prompt` with `extra` merged into the context.
- Produces: `suggestionsFor(module: string): TranslationKeys[]` — 2–3 keys per module that the existing tools can answer (sales/reports/overview → doanh thu, top hàng, nhân viên; stock/receipts/issues/transfer/stocktake/products → tồn kho theo loại vàng, hàng chậm bán; cashbook/ledger/shiftReport → hóa đơn treo, doanh thu hôm nay; priceList → giá vàng hiện tại, biến động giá; customers → top khách hàng); default = existing `assistant.suggest.*` keys.
- `streamAssistant(messages, onEvent, signal, quickAction?, context?)`.

- [ ] **Step 1: Implement** provider, panel, suggestions, wiring:
  - `WorkspaceShell`: wrap in `AssistantPanelProvider activeModule={active}`; `openModule = (id) => id === "assistant" ? setOpen(true) : openTab(id)` passed to `SmartSearch`, `AppLauncher`, `FunctionsTab`; header `onOpenTool = (id) => id === "assistant" ? toggle() : openTab(id)`. Body becomes a flex row: left column (TabStrip + panels, `min-w-0 flex-1`) and the panel (docked ≥ 1440 px via `matchMedia`, else `absolute right-0 top-0 bottom-0 z-30 shadow-xl`).
  - Panel header: title, scope line `Đang ở: {screen} · {branch}`, buttons history [≡] (toggles `ConversationList` inside the panel), new [+], close [×]. Body: `MessageList` or, when empty, `suggestionsFor(module)` chips; quick-action chips; `Composer`.
  - Send: build `AssistantContext` at send time from `activeModule` (`screen` = `t("module." + id)` or the Functions-tab label for `home`) and `useBranch().selected`; store `scope = "Hỏi từ: {screen} · {branchName | t('branch.all')}"` on the user message.
  - Global keys: `Ctrl+J` toggles (ignore when `altKey/metaKey`); `Esc` closes when focus is inside the panel.
  - Drag handle on the panel's left edge; clamp and persist width.
  - Remove `assistant` from `MODULE_SCREENS`; delete `Assistant.tsx`; remove `max-xl:hidden` from the header Bot button.
  - i18n: new keys for panel title, buttons (mở lịch sử, cuộc trò chuyện mới, đóng), `Đang ở`, `Hỏi từ`, suggestion texts — in both locales.

- [ ] **Step 2: Type-check**

Run: `npx tsc --noEmit -p .`
Expected: exit 0, no output.

- [ ] **Step 3: Manual checks** (`npm run tauri dev`, backend running, `AI_PROVIDER=gemini`):
  1. Header button, `Ctrl+J`, Smart Search "Trợ lý AI" all open the panel; no "Trợ lý AI" tab appears.
  2. Window 1280 px, Bán hàng with items in the cart: open/close panel → cart intact, Thanh toán button reachable (overlay). Window ≥ 1440 px → panel docked, screen narrows.
  3. On Kho tab ask "tồn kho theo loại vàng" → user message shows `Hỏi từ: Tồn kho · <chi nhánh>`; switch branch in header, ask again → new branch in the line and in the answer.
  4. Quick action "Hóa đơn treo" with a branch selected → answer names that branch.
  5. Resize panel, reload app → width remembered; history [≡] lists old conversations.

---

### Task 3: Frontend — ✦ button on Báo cáo → Doanh thu

**Files:**
- Modify: `src/features/reports/views/RevenueReport.tsx`
- Modify: `src/libs/i18n/locales/vi.json`, `en.json`

**Interfaces:**
- Consumes: `useAssistantPanel().ask` and `AssistantContext` (Task 2); `ReportProps { branchId, period, refreshKey }` already passed to `RevenueReport`.

- [ ] **Step 1: Implement** a button labelled "✦ Nhận xét bằng AI" (i18n `assistant.ask.revenue.button`) in the report's toolbar/header area. On click: `ask(t("assistant.ask.revenue.prompt", { branch, range }), { report: "revenue", from: period.from, to: period.to })` where `branch` = selected branch name or `t("branch.all")`, `range` = `"từ dd/MM/yyyy đến dd/MM/yyyy"` or `t("assistant.ask.allTime")` ("toàn bộ thời gian") when `period.from` is null. Prompt copy (vi): `"Tóm tắt và nhận xét doanh thu {{branch}} {{range}}, so với kỳ trước cùng độ dài."`

- [ ] **Step 2: Type-check**

Run: `npx tsc --noEmit -p .`
Expected: exit 0.

- [ ] **Step 3: Manual checks**
  1. Báo cáo → Doanh thu, kỳ 30 ngày, một chi nhánh → bấm ✦: panel opens, new conversation, answer gives **tiền bán** matching the table's Doanh thu and **doanh thu thuần**, with the difference named chiết khấu.
  2. Kỳ "Tất cả" → prompt says "toàn bộ thời gian", no "null".

---

### Task 4: Knowledge base and full verification

**Files:**
- Modify: `E:\obsidian\Gold Kiem Kho\kien-truc\Trợ lý AI.md`, `E:\obsidian\Gold Kiem Kho\tham-chieu\Module giao diện.md`, `E:\obsidian\Gold Kiem Kho\kien-truc\Desktop Tauri React.md`, `E:\obsidian\Gold Kiem Kho\Nhật ký knowledge base.md`; set design page status to `đã triển khai`.

- [ ] **Step 1: Full backend suite** — `./gradlew.bat test`. Expected: all pass except the 2 pre-existing `TransactionTimesTests` failures (unrelated, reported separately).
- [ ] **Step 2: Type-check** — `npx tsc --noEmit -p .` exit 0.
- [ ] **Step 3: Update KB**: panel replaces tab, context contract, `Ctrl+J`, revenue rule, quick actions per branch; log line.
