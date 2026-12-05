package vn.futurix.gold.features.assistant.repositories;

import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Truy vấn cho công cụ của trợ lý AI: SQL thuần, CHỈ ĐỌC (gọi trong transaction readOnly).
 * Ngày trả về dạng chuỗi yyyy-mm-dd để AI đọc thẳng. Chi nhánh lọc theo uuid; null = mọi chi nhánh.
 */
@Repository
@RequiredArgsConstructor
public class AssistantRepository {

    /** Hóa đơn tính vào số liệu: đã thu chi, chưa xóa, đúng chi nhánh và kỳ (giống trang Tổng quan). */
    private static final String SETTLED_IN_PERIOD = " " + """
            i.deleted_at is null and i.status = 'SETTLED'
              and (cast(:branch as uuid) is null or i.branch_id = (select b.id from organization.branches b where b.uuid = :branch))
              and i.invoice_date between :from and :to
            """;

    /** Tiền vốn một món: capital_cost, chưa có thì giá mua + công gốc + đá gốc. */
    private static final String CAPITAL = "(case when p.capital_cost > 0 then p.capital_cost "
            + "else p.purchase_price + p.cost_labor_fee + p.cost_stone_fee end)";

    /** Doanh thu một dòng bán sau khi chia chiết khấu của hóa đơn theo tiền hàng. */
    private static final String LINE_REVENUE = "(l.amount * case when i.sell_amount > 0 "
            + "then 1 - i.discount_amount / i.sell_amount else 1 end)";

    private final NamedParameterJdbcTemplate jdbc;

    private static final String INVOICE_COLUMNS = """
            i.uuid as id, i.invoice_no, to_char(i.invoice_date, 'YYYY-MM-DD') as date,
            to_char(i.transaction_time, 'HH24:MI:SS') as time, b.name as branch,
            i.status, i.customer_name, coalesce(i.employee_name, i.staff_name) as employee,
            i.sell_amount, i.buy_amount, i.discount_amount, i.net_amount,
            i.cash_amount, i.transfer_amount,
            (select count(*) from sales.invoice_lines l where l.invoice_id = i.id) as line_count
            """;

    public Map<String, Object> invoiceSearch(UUID branch, LocalDate from, LocalDate to, String status,
                                              String invoiceNo, int limit, int offset, boolean includeLines) {
        var params = period(branch, from, to).addValue("status", status).addValue("invoiceNo", invoiceNo)
                .addValue("limit", limit).addValue("offset", offset);
        String filter = """
                 where i.invoice_date between :from and :to
                   and (cast(:branch as uuid) is null or b.uuid = :branch)
                   and ((:status = 'ALL' and i.deleted_at is null) or i.status = :status)
                   and (:invoiceNo = '' or lower(i.invoice_no) = lower(:invoiceNo))
                """;
        Long total = jdbc.queryForObject("select count(*) from sales.invoices i join organization.branches b on b.id = i.branch_id" + filter, params, Long.class);
        var rows = jdbc.queryForList("select " + INVOICE_COLUMNS + " from sales.invoices i join organization.branches b on b.id = i.branch_id"
                + filter + " order by i.invoice_date desc, i.transaction_time desc, i.id desc limit :limit offset :offset", params);
        if (includeLines && !rows.isEmpty()) attachLines(rows);
        String scope = branch == null ? "Tất cả chi nhánh" : jdbc.queryForObject(
                "select name from organization.branches where uuid = :branch", params, String.class);
        return Map.of("from", from.toString(), "to", to.toString(), "status", status,
                "branch", scope, "total", total == null ? 0 : total, "offset", offset, "has_more", offset + rows.size() < (total == null ? 0 : total), "invoices", rows);
    }

    public Map<String, Object> invoiceDetail(UUID id) {
        var rows = jdbc.queryForList("select " + INVOICE_COLUMNS + " from sales.invoices i join organization.branches b on b.id = i.branch_id where i.uuid = :id",
                new MapSqlParameterSource("id", id));
        if (rows.isEmpty()) return Map.of("found", false);
        attachLines(rows);
        return Map.of("found", true, "invoice", rows.getFirst());
    }

    private void attachLines(List<Map<String, Object>> invoices) {
        var ids = invoices.stream().map(row -> row.get("id")).toList();
        var lines = jdbc.queryForList("""
                select i.uuid as invoice_id, l.line_no, l.kind, l.code, l.name, l.gold_type_code,
                       l.qty, l.total_weight, l.stone_weight, l.price, l.labor_fee, l.stone_fee, l.amount
                from sales.invoice_lines l join sales.invoices i on i.id = l.invoice_id
                where i.uuid in (:ids) order by i.id, l.line_no limit 200
                """, new MapSqlParameterSource("ids", ids));
        for (var row : invoices) {
            var selected = lines.stream().filter(line -> row.get("id").equals(line.get("invoice_id"))).toList();
            row.put("lines", selected);
            row.put("lines_truncated", selected.size() < ((Number) row.get("line_count")).longValue());
        }
    }

    private static MapSqlParameterSource period(UUID branch, LocalDate from, LocalDate to) {
        return new MapSqlParameterSource().addValue("branch", branch).addValue("from", from).addValue("to", to);
    }

    public List<Map<String, Object>> branches() {
        return jdbc.queryForList("""
                select uuid as id, code, name, is_main
                from organization.branches
                where deleted_at is null and is_active
                order by is_main desc, name
                """, new MapSqlParameterSource());
    }

    /** Tổng kỳ: tiền bán, chiết khấu, doanh thu thuần, tiền mua vào, số hóa đơn, số món bán. */
    public Map<String, Object> salesTotals(UUID branch, LocalDate from, LocalDate to) {
        MapSqlParameterSource p = period(branch, from, to);
        Map<String, Object> totals = jdbc.queryForMap("""
                select round(coalesce(sum(i.sell_amount), 0), 0) as sell_amount,
                       round(coalesce(sum(i.discount_amount), 0), 0) as discount,
                       round(coalesce(sum(i.sell_amount - i.discount_amount), 0), 0) as net_revenue,
                       round(coalesce(sum(i.buy_amount), 0), 0) as buy_amount,
                       count(*) as invoices
                from sales.invoices i
                where""" + SETTLED_IN_PERIOD, p);
        Long items = jdbc.queryForObject("""
                select coalesce(sum(l.qty), 0)
                from sales.invoice_lines l join sales.invoices i on i.id = l.invoice_id
                where l.kind = 'SELL' and""" + SETTLED_IN_PERIOD, p, Long.class);
        totals.put("items_sold", items == null ? 0 : items);
        return totals;
    }

    /** Doanh thu theo ngày / tháng / chi nhánh. */
    public List<Map<String, Object>> salesSeries(UUID branch, LocalDate from, LocalDate to, String groupBy) {
        String key = switch (groupBy) {
            case "month" -> "to_char(i.invoice_date, 'YYYY-MM')";
            case "branch" -> "(select b.name from organization.branches b where b.id = i.branch_id)";
            case "weekday" -> "to_char(i.invoice_date, 'ID')";
            case "hour" -> "lpad(cast(extract(hour from i.transaction_time) as text), 2, '0')";
            default -> "to_char(i.invoice_date, 'YYYY-MM-DD')";
        };
        return jdbc.queryForList("""
                select %s as label,
                       round(sum(i.sell_amount - i.discount_amount), 0) as net_revenue,
                       round(sum(i.buy_amount), 0) as buy_amount,
                       count(*) as invoices
                from sales.invoices i
                where %s
                group by 1
                order by 1
                """.formatted(key, SETTLED_IN_PERIOD), period(branch, from, to));
    }

    /** Bán chạy theo nhóm hàng / tuổi vàng / món: số món, trọng lượng vàng, doanh thu, lãi gộp. */
    public List<Map<String, Object>> topSelling(UUID branch, LocalDate from, LocalDate to, String by, int limit) {
        String key = switch (by) {
            case "gold_type" -> "coalesce(l.gold_type_code, '?')";
            case "product" -> "l.name";
            default -> "coalesce(g.name, '(không nhóm)')";
        };
        return jdbc.queryForList("""
                select %s as label,
                       sum(l.qty) as qty,
                       round(sum(l.total_weight - l.stone_weight), 4) as gold_weight,
                       round(sum(%s), 0) as revenue,
                       round(sum(%s) - coalesce(sum(%s), 0), 0) as gross_profit
                from sales.invoice_lines l
                join sales.invoices i on i.id = l.invoice_id
                left join catalog.products p on p.id = l.product_id
                left join catalog.product_groups g on g.id = p.group_id
                where l.kind = 'SELL' and %s
                group by 1
                order by revenue desc
                limit :limit
                """.formatted(key, LINE_REVENUE, LINE_REVENUE, CAPITAL, SETTLED_IN_PERIOD),
                period(branch, from, to).addValue("limit", limit));
    }

    /** Doanh số theo nhân viên. */
    public List<Map<String, Object>> staffSales(UUID branch, LocalDate from, LocalDate to) {
        return jdbc.queryForList("""
                select coalesce(nullif(i.employee_name, ''), nullif(i.staff_name, ''), '(không ghi)') as staff,
                       count(*) as invoices,
                       round(sum(i.sell_amount - i.discount_amount), 0) as net_revenue,
                       round(sum(i.buy_amount), 0) as buy_amount
                from sales.invoices i
                where""" + SETTLED_IN_PERIOD + """
                group by 1
                order by net_revenue desc
                """, period(branch, from, to));
    }

    /** Khách mua nhiều nhất (khách lẻ không tên gộp chung). */
    public List<Map<String, Object>> topCustomers(UUID branch, LocalDate from, LocalDate to, int limit) {
        return jdbc.queryForList("""
                select coalesce(nullif(i.customer_name, ''), '(khách lẻ)') as customer,
                       max(i.customer_phone) as phone,
                       count(*) as invoices,
                       round(sum(i.sell_amount - i.discount_amount), 0) as net_revenue,
                       round(sum(i.buy_amount), 0) as sold_to_shop
                from sales.invoices i
                where""" + SETTLED_IN_PERIOD + """
                group by 1
                order by net_revenue desc
                limit :limit
                """, period(branch, from, to).addValue("limit", limit));
    }

    /** Tồn kho hiện tại theo tuổi vàng / nhóm hàng / kho. */
    public List<Map<String, Object>> stock(UUID branch, String by) {
        String key = switch (by) {
            case "product_group" -> "g.name";
            case "warehouse" -> "coalesce(w.name, '(chưa có kho)')";
            default -> "gt.code";
        };
        return jdbc.queryForList("""
                select %s as label,
                       count(*) as items,
                       round(coalesce(sum(p.gold_weight), 0), 4) as gold_weight,
                       round(coalesce(sum(%s), 0), 0) as capital
                from catalog.products p
                join catalog.gold_types gt on gt.id = p.gold_type_id
                join catalog.product_groups g on g.id = p.group_id
                left join inventory.warehouses w on w.id = p.warehouse_id
                where p.deleted_at is null and p.status = 'IN_STOCK'
                  and (cast(:branch as uuid) is null or p.branch_id = (select b.id from organization.branches b where b.uuid = :branch))
                group by 1
                order by gold_weight desc
                """.formatted(key, CAPITAL), new MapSqlParameterSource("branch", branch));
    }

    /** Hàng tồn lâu: nằm kho từ minDays ngày trở lên (tính từ ngày tạo món), lâu nhất trước. */
    public List<Map<String, Object>> slowMoving(UUID branch, int minDays, int limit) {
        return jdbc.queryForList("""
                select p.code, p.name, g.name as product_group, gt.code as gold_type,
                       round(p.gold_weight, 4) as gold_weight, w.name as warehouse,
                       to_char(p.created_at, 'YYYY-MM-DD') as since,
                       (current_date - cast(p.created_at as date)) as days_in_stock,
                       round(%s, 0) as capital
                from catalog.products p
                join catalog.gold_types gt on gt.id = p.gold_type_id
                join catalog.product_groups g on g.id = p.group_id
                left join inventory.warehouses w on w.id = p.warehouse_id
                where p.deleted_at is null and p.status = 'IN_STOCK'
                  and p.created_at < now() - make_interval(days => :minDays)
                  and (cast(:branch as uuid) is null or p.branch_id = (select b.id from organization.branches b where b.uuid = :branch))
                order by p.created_at
                limit :limit
                """.formatted(CAPITAL),
                new MapSqlParameterSource("branch", branch).addValue("minDays", minDays).addValue("limit", limit));
    }

    /** Giá vàng hiện hành (giá lẻ, giá sỉ) của từng tuổi vàng. */
    public List<Map<String, Object>> currentGoldPrices() {
        return jdbc.queryForList("""
                select code, name, retail_buy_price, retail_sell_price, wholesale_buy_price, wholesale_sell_price,
                       to_char(effective_at at time zone 'Asia/Bangkok', 'YYYY-MM-DD HH24:MI') as effective_at
                from catalog.v_current_gold_prices
                order by sort_order, code
                """, new MapSqlParameterSource());
    }

    /** Hóa đơn treo (PENDING: đã lập, chưa thu chi), cũ nhất trước. */
    public List<Map<String, Object>> pendingInvoices(UUID branch, int limit) {
        return jdbc.queryForList("""
                select i.invoice_no, to_char(i.invoice_date, 'YYYY-MM-DD') as invoice_date,
                       to_char(i.transaction_time, 'HH24:MI') as time,
                       coalesce(nullif(i.customer_name, ''), '(khách lẻ)') as customer,
                       coalesce(nullif(i.employee_name, ''), i.staff_name) as staff,
                       round(i.sell_amount - i.discount_amount, 0) as sell_net,
                       round(i.buy_amount - i.wastage_amount, 0) as buy_net,
                       round(i.net_amount, 0) as net_amount,
                       b.name as branch
                from sales.invoices i
                join organization.branches b on b.id = i.branch_id
                where i.deleted_at is null and i.status = 'PENDING'
                  and (cast(:branch as uuid) is null or b.uuid = :branch)
                order by i.invoice_date, i.transaction_time nulls first, i.invoice_no
                limit :limit
                """, new MapSqlParameterSource("branch", branch).addValue("limit", limit));
    }

    /** Số hóa đơn treo và tổng tiền (để trả lời "còn bao nhiêu" kể cả khi danh sách bị cắt). */
    public Map<String, Object> pendingTotals(UUID branch) {
        return jdbc.queryForMap("""
                select count(*) as invoices, round(coalesce(sum(i.net_amount), 0), 0) as net_amount,
                       round(coalesce(sum(greatest(i.net_amount, 0)), 0), 0) as receivable,
                       round(coalesce(sum(greatest(-i.net_amount, 0)), 0), 0) as payable
                from sales.invoices i
                where i.deleted_at is null and i.status = 'PENDING'
                  and (cast(:branch as uuid) is null or i.branch_id = (select b.id from organization.branches b where b.uuid = :branch))
                """, new MapSqlParameterSource("branch", branch));
    }

    /**
     * Lịch sử giá lẻ của một tuổi vàng (mã như '9999', '18K'; khớp cả '99.99') trong kỳ, kèm mốc giá ngay trước kỳ.
     * Gộp theo ngày: giá cuối ngày.
     */
    public List<Map<String, Object>> goldPriceHistory(String code, LocalDate from, LocalDate to) {
        return jdbc.queryForList("""
                with t as (
                    select id, code from catalog.gold_types
                    where deleted_at is null
                      and (upper(code) = upper(:code) or replace(code, '.', '') = replace(:code, '.', ''))
                    limit 1
                ), p as (
                    select gp.effective_at, gp.retail_buy_price, gp.retail_sell_price
                    from catalog.gold_prices gp join t on t.id = gp.gold_type_id
                    where greatest(gp.retail_buy_price, gp.retail_sell_price) > 0
                ), in_period as (
                    select distinct on (cast(effective_at at time zone 'Asia/Bangkok' as date))
                           cast(effective_at at time zone 'Asia/Bangkok' as date) as day, retail_buy_price, retail_sell_price
                    from p
                    where cast(effective_at at time zone 'Asia/Bangkok' as date) between :from and :to
                    order by cast(effective_at at time zone 'Asia/Bangkok' as date), effective_at desc
                ), before as (
                    select cast(effective_at at time zone 'Asia/Bangkok' as date) as day, retail_buy_price, retail_sell_price
                    from p
                    where cast(effective_at at time zone 'Asia/Bangkok' as date) < :from
                    order by effective_at desc
                    limit 1
                )
                select (select code from t) as gold_type, to_char(day, 'YYYY-MM-DD') as day, retail_buy_price, retail_sell_price,
                       day < :from as before_period
                from (select * from before union all select * from in_period) x
                order by day
                """, new MapSqlParameterSource("code", code).addValue("from", from).addValue("to", to));
    }

    /** Mã các tuổi vàng đang dùng (gợi ý cho AI khi không khớp mã). */
    public List<String> goldTypeCodes() {
        return jdbc.queryForList("select code from catalog.gold_types where deleted_at is null order by sort_order, code",
                new MapSqlParameterSource(), String.class);
    }

    /** Tìm món theo mã / mã vạch / tên (không phân biệt hoa thường). */
    public List<Map<String, Object>> findProducts(String query, boolean inStockOnly, int limit) {
        return jdbc.queryForList("""
                select p.code, p.barcode, p.name, g.name as product_group, gt.code as gold_type,
                       round(p.total_weight, 4) as total_weight, round(p.gold_weight, 4) as gold_weight,
                       p.labor_fee, p.sell_price, cast(p.status as text) as status,
                       w.name as warehouse, b.name as branch
                from catalog.products p
                join catalog.gold_types gt on gt.id = p.gold_type_id
                join catalog.product_groups g on g.id = p.group_id
                join organization.branches b on b.id = p.branch_id
                left join inventory.warehouses w on w.id = p.warehouse_id
                where p.deleted_at is null
                  and (not :inStockOnly or p.status = 'IN_STOCK')
                  and (p.code ilike :q or p.barcode ilike :q or p.name ilike :q or p.sub_code ilike :q)
                order by p.code
                limit :limit
                """, new MapSqlParameterSource("q", "%" + query.trim() + "%")
                .addValue("inStockOnly", inStockOnly).addValue("limit", limit));
    }
}
