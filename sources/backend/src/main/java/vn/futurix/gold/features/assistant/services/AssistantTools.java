package vn.futurix.gold.features.assistant.services;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import vn.futurix.gold.features.assistant.dtos.AssistantChat.Chart;
import vn.futurix.gold.features.assistant.dtos.AssistantChat.Series;
import vn.futurix.gold.features.assistant.repositories.AssistantRepository;

import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Công cụ của trợ lý AI: khai báo (tên, mô tả, JSON Schema) và thực thi. Tất cả CHỈ ĐỌC,
 * riêng show_chart chỉ ghi biểu đồ vào danh sách trả về giao diện.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class AssistantTools {

    public static final ZoneId ZONE = ZoneId.of("Asia/Bangkok");
    private static final int MAX_LIMIT = 50;
    private static final int MAX_CHART_POINTS = 60;
    private static final ObjectMapper JSON = new ObjectMapper();

    private final AssistantRepository repository;
    @org.springframework.beans.factory.annotation.Autowired
    private MarketResearchService marketResearch;

    /** Lỗi do tham số AI đưa vào: trả về cho AI dưới dạng tool_result is_error để nó tự sửa. */
    public static class ToolInputException extends RuntimeException {
        public ToolInputException(String message) {
            super(message);
        }
    }

    // ------------------------------------------------------------------ khai báo

    private static final Map<String, Object> BRANCH = Map.of("type", "string",
            "description", "id (uuid) chi nhánh lấy từ list_branches; bỏ trống = mọi chi nhánh");
    private static final Map<String, Object> FROM = Map.of("type", "string",
            "description", "Ngày bắt đầu, dạng YYYY-MM-DD (tính cả ngày này)");
    private static final Map<String, Object> TO = Map.of("type", "string",
            "description", "Ngày kết thúc, dạng YYYY-MM-DD (tính cả ngày này)");

    private static Map<String, Object> limit(int fallback) {
        return Map.of("type", "integer", "minimum", 1, "maximum", MAX_LIMIT,
                "description", "Số dòng tối đa, mặc định " + fallback);
    }

    private static Map<String, Object> choice(String description, String... values) {
        return Map.of("type", "string", "enum", List.of(values), "description", description);
    }

    /** Khai báo một công cụ, trung lập với nhà cung cấp AI: tên, mô tả, các tham số (JSON Schema) và tham số bắt buộc. */
    public record Spec(String name, String description, Map<String, Object> properties, List<String> required) {

        /** Dạng công cụ của chuẩn OpenAI Chat Completions (OpenAI, OpenRouter). */
        public Map<String, Object> toOpenAi() {
            Map<String, Object> parameters = new LinkedHashMap<>();
            parameters.put("type", "object");
            parameters.put("properties", properties);
            parameters.put("required", required);
            return Map.of("type", "function",
                    "function", Map.of("name", name, "description", description, "parameters", parameters));
        }
    }

    private static Spec tool(String name, String description, Map<String, Object> properties, List<String> required) {
        return new Spec(name, description, properties, required);
    }

    private static Map<String, Object> props(Object... pairs) {
        Map<String, Object> map = new LinkedHashMap<>();
        for (int i = 0; i < pairs.length; i += 2) map.put((String) pairs[i], pairs[i + 1]);
        return map;
    }

    /** Danh sách công cụ, thứ tự cố định (để prompt cache không bị vô hiệu). */
    public static final List<Spec> SPECS = List.of(
            tool("market_context", "Tra cứu thông tin thị trường vàng công khai mới nhất trên mạng: giá Việt Nam/quốc tế, USD, tin kinh tế. "
                    + "Bắt buộc dùng khi phân tích dự báo giá/xu hướng kết hợp gold_price_history. Trả nguồn và thời điểm truy cập. "
                    + "available=false nghĩa là KHÔNG có dữ liệu mạng đã xác minh; phải nói rõ, không bịa nguồn. Không nhận dữ liệu khách hàng.", props(), List.of()),
            tool("invoice_report",
                    "Trả bảng kê chi tiết hóa đơn trực tiếp cho người dùng, do backend dựng từ dữ liệu thật. "
                            + "ƯU TIÊN công cụ này khi người dùng muốn xem/liệt kê/bảng kê chi tiết hóa đơn; nhanh hơn search_invoices rồi viết lại. "
                            + "Kết quả sẽ được hiển thị ngay, kết thúc câu trả lời. Nếu cần phân tích/so sánh thêm thì dùng search_invoices thay thế. "
                            + "Mặc định SETTLED, lấy dòng hàng tự động; các tham số ngày, chi nhánh, trạng thái lọc chính xác theo yêu cầu.",
                    props("from", FROM, "to", TO, "branch_id", BRANCH,
                            "status", choice("Trạng thái", "SETTLED", "PENDING", "DELETED", "ALL"),
                            "invoice_no", Map.of("type", "string", "description", "Mã chính xác nếu có"),
                            "offset", Map.of("type", "integer", "minimum", 0, "maximum", 10000), "limit", limit(20)), List.of("from", "to")),
            tool("search_invoices",
                    "Danh sách/bảng kê hóa đơn mua bán theo kỳ, mã và trạng thái; gồm mã, giờ phút giây, khách, nhân viên, chi nhánh, tiền. "
                            + "include_lines=true để lấy từng món, số lượng, trọng lượng, đơn giá và thành tiền ngay trong một lần gọi. "
                            + "Dùng khi người dùng hỏi CHI TIẾT hóa đơn hoặc bảng kê; không thay bằng số liệu tổng hợp. Mặc định SETTLED. "
                            + "ALL không gồm đã xóa; muốn xem đã xóa chọn DELETED. Có phân trang và cờ lines_truncated, phải báo rõ nếu chưa đầy đủ.",
                    props("from", FROM, "to", TO, "branch_id", BRANCH,
                            "status", choice("Trạng thái", "SETTLED", "PENDING", "DELETED", "ALL"),
                            "invoice_no", Map.of("type", "string", "description", "Mã hóa đơn chính xác, bỏ trống để xem cả kỳ"),
                            "include_lines", Map.of("type", "boolean", "description", "Lấy dòng hàng, mặc định false"),
                            "offset", Map.of("type", "integer", "minimum", 0, "maximum", 10000), "limit", limit(20)), List.of("from", "to")),
            tool("invoice_detail", "Chi tiết một hóa đơn theo UUID lấy từ search_invoices: đầy đủ số tiền và tối đa 200 dòng hàng. Không đoán UUID.",
                    props("invoice_id", Map.of("type", "string", "description", "UUID của hóa đơn trong kết quả search_invoices")), List.of("invoice_id")),
            tool("list_branches",
                    "Danh sách chi nhánh (id, mã, tên). Gọi khi người dùng nhắc tên một chi nhánh, để lấy id lọc cho các công cụ khác.",
                    props(), List.of()),
            tool("sales_summary",
                    "Tổng hợp bán hàng trong kỳ: tiền bán, chiết khấu, doanh thu thuần, tiền mua vào của khách, số hóa đơn, số món bán; "
                            + "kèm chuỗi số liệu theo ngày / tháng / chi nhánh / thứ trong tuần / giờ. Gọi cho mọi câu hỏi về doanh thu, doanh số, "
                            + "số hóa đơn, so sánh giữa các kỳ (gọi một lần cho mỗi kỳ).",
                    props("from", FROM, "to", TO, "branch_id", BRANCH,
                            "group_by", choice("Cách chia chuỗi số liệu, mặc định day", "day", "month", "branch", "weekday", "hour", "none")),
                    List.of("from", "to")),
            tool("top_selling",
                    "Hàng bán chạy trong kỳ theo nhóm hàng / tuổi vàng / từng món: số món, trọng lượng vàng (chỉ), doanh thu, lãi gộp "
                            + "(doanh thu trừ tiền vốn). Gọi khi hỏi bán chạy, bán ế, lãi theo nhóm, cơ cấu doanh thu.",
                    props("from", FROM, "to", TO, "branch_id", BRANCH,
                            "by", choice("Gộp theo, mặc định product_group", "product_group", "gold_type", "product"),
                            "limit", limit(10)),
                    List.of("from", "to")),
            tool("staff_sales",
                    "Doanh số theo nhân viên trong kỳ: số hóa đơn, doanh thu thuần, tiền mua vào. Gọi khi hỏi về nhân viên bán hàng.",
                    props("from", FROM, "to", TO, "branch_id", BRANCH),
                    List.of("from", "to")),
            tool("top_customers",
                    "Khách hàng mua nhiều nhất trong kỳ: số hóa đơn, doanh thu thuần, tiền cửa hàng mua lại của khách. Gọi khi hỏi về khách hàng.",
                    props("from", FROM, "to", TO, "branch_id", BRANCH, "limit", limit(10)),
                    List.of("from", "to")),
            tool("stock_summary",
                    "Tồn kho hiện tại (không theo kỳ): số món, trọng lượng vàng (chỉ), tiền vốn; gộp theo tuổi vàng / nhóm hàng / kho. "
                            + "Gọi khi hỏi còn bao nhiêu hàng, tồn kho, vốn đang nằm trong hàng.",
                    props("branch_id", BRANCH,
                            "by", choice("Gộp theo, mặc định gold_type", "gold_type", "product_group", "warehouse")),
                    List.of()),
            tool("slow_moving_stock",
                    "Các món tồn kho lâu, lâu nhất trước: mã, tên, nhóm, tuổi vàng, trọng lượng, kho, số ngày nằm kho, tiền vốn. "
                            + "Gọi khi hỏi hàng tồn lâu, hàng chậm bán, nên xả / nấu lại món nào.",
                    props("branch_id", BRANCH,
                            "min_days", Map.of("type", "integer", "minimum", 1, "description", "Tồn từ bao nhiêu ngày trở lên, mặc định 180"),
                            "limit", limit(20)),
                    List.of()),
            tool("current_gold_prices",
                    "Bảng giá vàng hiện hành của cửa hàng theo tuổi vàng: giá mua vào / bán ra lẻ và sỉ (đồng / chỉ), thời điểm áp dụng.",
                    props(), List.of()),
            tool("gold_price_history",
                    "Diễn biến giá lẻ (mua vào / bán ra, đồng / chỉ) của một tuổi vàng trong kỳ, giá cuối mỗi ngày có đổi giá, "
                            + "kèm mốc giá ngay trước kỳ (before_period = true) để tính tăng / giảm. Gọi khi hỏi giá vàng tăng hay giảm, biến động giá.",
                    props("gold_type", Map.of("type", "string", "description", "Mã tuổi vàng, vd. 9999, 980, 18K, 10K"),
                            "from", FROM, "to", TO),
                    List.of("gold_type", "from", "to")),
            tool("pending_invoices",
                    "Hóa đơn treo (đã lập nhưng chưa thu chi): tổng số, tổng tiền và danh sách cũ nhất trước "
                            + "(số hóa đơn, ngày giờ, khách, nhân viên, tiền). net_amount > 0 là khách phải trả, < 0 là cửa hàng phải trả.",
                    props("branch_id", BRANCH, "limit", limit(20)),
                    List.of()),
            tool("find_products",
                    "Tìm món hàng theo mã, mã phụ, mã vạch hoặc một phần tên: trọng lượng, tiền công, giá bán, trạng thái, kho, chi nhánh.",
                    props("query", Map.of("type", "string", "description", "Chuỗi cần tìm"),
                            "in_stock_only", Map.of("type", "boolean", "description", "Chỉ món còn trong kho, mặc định true"),
                            "limit", limit(20)),
                    List.of("query")),
            tool("show_chart",
                    "Hiển thị một biểu đồ dưới câu trả lời. Gọi SAU KHI đã lấy số liệu, khi câu trả lời có xu hướng theo thời gian (line), "
                            + "so sánh nhiều mục (bar) hoặc cơ cấu tỉ trọng (pie) từ 3 điểm trở lên. Tối đa 2 biểu đồ cho một câu trả lời.",
                    props("type", choice("Loại biểu đồ", "bar", "line", "pie"),
                            "title", Map.of("type", "string", "description", "Tiêu đề ngắn"),
                            "unit", Map.of("type", "string", "description", "Đơn vị giá trị, vd. \"đ\", \"chỉ\", \"hóa đơn\""),
                            "labels", Map.of("type", "array", "items", Map.of("type", "string"), "maxItems", MAX_CHART_POINTS,
                                    "description", "Nhãn trục X / tên phần"),
                            "series", Map.of("type", "array", "minItems", 1, "maxItems", 3,
                                    "description", "Các dãy số, mỗi dãy cùng độ dài với labels (biểu đồ pie chỉ dùng dãy đầu)",
                                    "items", Map.of("type", "object", "required", List.of("name", "values"),
                                            "properties", Map.of(
                                                    "name", Map.of("type", "string"),
                                                    "values", Map.of("type", "array", "items", Map.of("type", "number")))))),
                    List.of("type", "title", "labels", "series"))
    );


    // ------------------------------------------------------------------ thực thi

    /** Kết quả chạy một công cụ để gửi lại cho AI: nội dung (JSON hoặc câu báo lỗi) và có phải lỗi không. */
    public record Outcome(String content, boolean error) {
    }

    /**
     * Chạy một công cụ, không ném lỗi: tham số sai hoặc lỗi truy vấn thành Outcome lỗi để AI tự sửa / báo lại.
     * Biểu đồ từ show_chart được thêm vào {@code charts}.
     */
    @Transactional(readOnly = true)
    public Outcome run(String name, Map<String, Object> input, List<Chart> charts) {
        try {
            return new Outcome(execute(name, input == null ? Map.of() : input, charts), false);
        } catch (ToolInputException e) {
            return new Outcome(e.getMessage(), true);
        } catch (RuntimeException e) {
            log.warn("Công cụ {} lỗi", name, e);
            return new Outcome("Lỗi khi lấy dữ liệu: " + e.getClass().getSimpleName(), true);
        }
    }

    /** Chạy một công cụ, trả JSON cho AI; tham số sai thì ném ToolInputException. */
    public String execute(String name, Map<String, Object> in, List<Chart> charts) {
        Object result = switch (name) {
            case "market_context" -> marketResearch.research();
            case "search_invoices", "invoice_report" -> {
                Period p = period(in);
                String status = string(in, "status", "SETTLED").toUpperCase(java.util.Locale.ROOT);
                if (!List.of("SETTLED", "PENDING", "DELETED", "ALL").contains(status)) throw new ToolInputException("Trạng thái hóa đơn không hợp lệ");
                Object rawOffset = in.get("offset");
                int offset = rawOffset instanceof Number n ? n.intValue() : 0;
                if (offset < 0 || offset > 10000) throw new ToolInputException("offset phải từ 0 đến 10000");
                yield repository.invoiceSearch(branch(in), p.from(), p.to(), status, string(in, "invoice_no", "").trim(),
                        limit(in, 20), offset, "invoice_report".equals(name) || Boolean.TRUE.equals(in.get("include_lines")));
            }
            case "invoice_detail" -> {
                UUID id;
                try { id = UUID.fromString(string(in, "invoice_id", "")); }
                catch (IllegalArgumentException e) { throw new ToolInputException("invoice_id phải là UUID lấy từ search_invoices"); }
                yield repository.invoiceDetail(id);
            }
            case "list_branches" -> repository.branches();
            case "sales_summary" -> {
                Period p = period(in);
                String groupBy = string(in, "group_by", "day");
                Map<String, Object> out = new LinkedHashMap<>();
                out.put("from", p.from().toString());
                out.put("to", p.to().toString());
                out.put("totals", repository.salesTotals(branch(in), p.from(), p.to()));
                if (!"none".equals(groupBy)) out.put("series", repository.salesSeries(branch(in), p.from(), p.to(), groupBy));
                yield out;
            }
            case "top_selling" -> {
                Period p = period(in);
                yield repository.topSelling(branch(in), p.from(), p.to(), string(in, "by", "product_group"), limit(in, 10));
            }
            case "staff_sales" -> {
                Period p = period(in);
                yield repository.staffSales(branch(in), p.from(), p.to());
            }
            case "top_customers" -> {
                Period p = period(in);
                yield repository.topCustomers(branch(in), p.from(), p.to(), limit(in, 10));
            }
            case "stock_summary" -> repository.stock(branch(in), string(in, "by", "gold_type"));
            case "slow_moving_stock" -> repository.slowMoving(branch(in), positive(in, "min_days", 180), limit(in, 20));
            case "current_gold_prices" -> repository.currentGoldPrices();
            case "gold_price_history" -> {
                Period p = period(in);
                String code = string(in, "gold_type", "").trim();
                List<Map<String, Object>> rows = code.isEmpty() ? List.of() : repository.goldPriceHistory(code, p.from(), p.to());
                if (rows.isEmpty()) {
                    throw new ToolInputException("Không có giá cho tuổi vàng \"" + code + "\" trong kỳ. Các mã tuổi vàng: "
                            + String.join(", ", repository.goldTypeCodes()));
                }
                yield rows;
            }
            case "pending_invoices" -> Map.of(
                    "totals", repository.pendingTotals(branch(in)),
                    "invoices", repository.pendingInvoices(branch(in), limit(in, 20)));
            case "find_products" -> {
                String query = string(in, "query", "").trim();
                if (query.length() < 2) throw new ToolInputException("query cần ít nhất 2 ký tự");
                Object inStock = in.get("in_stock_only");
                yield repository.findProducts(query, !(inStock instanceof Boolean b) || b, limit(in, 20));
            }
            case "show_chart" -> {
                if (charts.size() >= 2) throw new ToolInputException("Đã có 2 biểu đồ, không thêm nữa");
                charts.add(chart(in));
                yield Map.of("shown", true);
            }
            default -> throw new ToolInputException("Không có công cụ " + name);
        };
        try {
            return JSON.writeValueAsString(result);
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("Không chuyển được kết quả sang JSON", e);
        }
    }

    private record Period(LocalDate from, LocalDate to) {
    }

    private static Period period(Map<String, Object> in) {
        LocalDate today = LocalDate.now(ZONE);
        LocalDate from = date(in, "from", today);
        LocalDate to = date(in, "to", today);
        if (from.isAfter(to)) return new Period(to, from);
        return new Period(from, to);
    }

    private static LocalDate date(Map<String, Object> in, String key, LocalDate fallback) {
        String value = string(in, key, null);
        if (value == null || value.isBlank()) return fallback;
        try {
            return LocalDate.parse(value.trim());
        } catch (DateTimeParseException e) {
            throw new ToolInputException(key + " phải có dạng YYYY-MM-DD, nhận được: " + value);
        }
    }

    private static UUID branch(Map<String, Object> in) {
        String value = string(in, "branch_id", null);
        if (value == null || value.isBlank()) return null;
        try {
            return UUID.fromString(value.trim());
        } catch (IllegalArgumentException e) {
            throw new ToolInputException("branch_id phải là id (uuid) lấy từ list_branches, nhận được: " + value);
        }
    }

    private static String string(Map<String, Object> in, String key, String fallback) {
        Object value = in.get(key);
        return value == null ? fallback : value.toString();
    }

    private static int positive(Map<String, Object> in, String key, int fallback) {
        Object value = in.get(key);
        if (value instanceof Number n && n.intValue() > 0) return n.intValue();
        return fallback;
    }

    private static int limit(Map<String, Object> in, int fallback) {
        return Math.min(positive(in, "limit", fallback), MAX_LIMIT);
    }

    @SuppressWarnings("unchecked")
    private static Chart chart(Map<String, Object> in) {
        String type = string(in, "type", "bar");
        if (!List.of("bar", "line", "pie").contains(type)) throw new ToolInputException("type phải là bar, line hoặc pie");
        if (!(in.get("labels") instanceof List<?> rawLabels) || rawLabels.isEmpty())
            throw new ToolInputException("labels phải là mảng chuỗi, không rỗng");
        if (rawLabels.size() > MAX_CHART_POINTS) throw new ToolInputException("Tối đa " + MAX_CHART_POINTS + " nhãn");
        List<String> labels = rawLabels.stream().map(String::valueOf).toList();
        if (!(in.get("series") instanceof List<?> rawSeries) || rawSeries.isEmpty())
            throw new ToolInputException("series phải là mảng, không rỗng");

        List<Series> series = new ArrayList<>();
        for (Object item : rawSeries.subList(0, Math.min(3, rawSeries.size()))) {
            if (!(item instanceof Map<?, ?> s) || !(s.get("values") instanceof List<?> rawValues))
                throw new ToolInputException("Mỗi series cần name và values");
            if (rawValues.size() != labels.size())
                throw new ToolInputException("Series \"" + s.get("name") + "\" có " + rawValues.size()
                        + " giá trị nhưng có " + labels.size() + " nhãn");
            List<Double> values = new ArrayList<>();
            for (Object v : rawValues) {
                if (!(v instanceof Number n)) throw new ToolInputException("values chỉ chứa số");
                values.add(n.doubleValue());
            }
            series.add(new Series(String.valueOf(((Map<String, Object>) s).getOrDefault("name", "")), values));
        }
        return new Chart(type, string(in, "title", ""), string(in, "unit", ""), labels, series);
    }
}
