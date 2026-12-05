package vn.futurix.gold.features.overview.repositories;

import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;
import vn.futurix.gold.features.overview.dtos.GoldPriceSeries;
import vn.futurix.gold.features.overview.dtos.OverviewResponse.Kpis;
import vn.futurix.gold.features.overview.dtos.OverviewResponse.RecentInvoice;
import vn.futurix.gold.features.overview.dtos.OverviewResponse.StockSlice;

import java.math.BigDecimal;
import java.sql.Time;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** Truy vấn cộng dồn cho trang Tổng quan (SQL thuần, chỉ đọc). */
@Repository
@RequiredArgsConstructor
public class OverviewRepository {

    /**
     * Hóa đơn tính vào số liệu: đã thu chi, chưa xóa, đúng chi nhánh (null = mọi chi nhánh) và kỳ.
     * Mở đầu bằng dấu cách: text block cắt khoảng trắng cuối dòng nên "where " đứng trước sẽ mất dấu cách.
     */
    private static final String SETTLED_IN_PERIOD = " " + """
            i.deleted_at is null and i.status = 'SETTLED'
              and (cast(:branchId as bigint) is null or i.branch_id = :branchId)
              and i.invoice_date between :from and :to
            """;

    private final NamedParameterJdbcTemplate jdbc;

    private static MapSqlParameterSource period(Long branchId, LocalDate from, LocalDate to) {
        return new MapSqlParameterSource().addValue("branchId", branchId).addValue("from", from).addValue("to", to);
    }

    public Kpis kpis(Long branchId, LocalDate from, LocalDate to) {
        MapSqlParameterSource p = period(branchId, from, to);
        Kpis totals = jdbc.queryForObject("""
                select coalesce(sum(i.sell_amount), 0) as revenue, coalesce(sum(i.buy_amount), 0) as buy, count(*) as invoices
                from sales.invoices i
                where """ + SETTLED_IN_PERIOD, p,
                (rs, n) -> new Kpis(rs.getBigDecimal("revenue"), rs.getBigDecimal("buy"), rs.getLong("invoices"), 0));
        Long items = jdbc.queryForObject("""
                select coalesce(sum(l.qty), 0)
                from sales.invoice_lines l join sales.invoices i on i.id = l.invoice_id
                where l.kind = 'SELL' and """ + SETTLED_IN_PERIOD, p, Long.class);
        return new Kpis(totals.revenue(), totals.buyAmount(), totals.invoices(), items == null ? 0 : items);
    }

    /** Doanh thu cộng theo ngày và giờ giao dịch (transaction_time luôn có từ V25). */
    public record DayHour(LocalDate date, int hour, BigDecimal revenue, long invoices) {
    }

    public List<DayHour> revenueByDayHour(Long branchId, LocalDate from, LocalDate to) {
        return jdbc.query("""
                select i.invoice_date as d, cast(extract(hour from i.transaction_time) as integer) as h,
                       sum(i.sell_amount) as revenue, count(*) as invoices
                from sales.invoices i
                where """ + SETTLED_IN_PERIOD + """
                group by 1, 2
                order by 1, 2
                """, period(branchId, from, to),
                (rs, n) -> new DayHour(rs.getObject("d", LocalDate.class), rs.getInt("h"),
                        rs.getBigDecimal("revenue"), rs.getLong("invoices")));
    }

    /** Nhóm hàng (nhóm lá của món) bán nhiều nhất: số món, doanh thu sau chiết khấu chia theo tiền hàng. */
    public record GroupSale(long id, UUID uuid, String name, long qty, BigDecimal revenue) {
    }

    public List<GroupSale> topGroups(Long branchId, LocalDate from, LocalDate to, int limit) {
        return jdbc.query("""
                select g.id, g.uuid, g.name, sum(l.qty) as qty,
                       sum(l.amount * case when i.sell_amount > 0 then 1 - i.discount_amount / i.sell_amount else 1 end) as revenue
                from sales.invoice_lines l
                join sales.invoices i on i.id = l.invoice_id
                join catalog.products p on p.id = l.product_id
                join catalog.product_groups g on g.id = p.group_id
                where l.kind = 'SELL' and """ + SETTLED_IN_PERIOD + """
                group by g.id, g.uuid, g.name
                order by qty desc, revenue desc
                limit :limit
                """, period(branchId, from, to).addValue("limit", limit),
                (rs, n) -> new GroupSale(rs.getLong("id"), rs.getObject("uuid", UUID.class), rs.getString("name"),
                        rs.getLong("qty"), rs.getBigDecimal("revenue")));
    }

    /** Tồn hiện tại theo tuổi vàng. Tiền vốn: capital_cost, chưa có thì giá mua + công gốc + đá gốc. */
    public record StockRow(StockSlice slice, BigDecimal capitalCost) {
    }

    public List<StockRow> stockByGoldType(Long branchId) {
        return jdbc.query("""
                select gt.uuid, gt.code, count(*) as items, coalesce(sum(p.gold_weight), 0) as weight,
                       coalesce(sum(case when p.capital_cost > 0 then p.capital_cost
                                         else p.purchase_price + p.cost_labor_fee + p.cost_stone_fee end), 0) as cost
                from catalog.products p
                join catalog.gold_types gt on gt.id = p.gold_type_id
                where p.deleted_at is null and p.status = 'IN_STOCK'
                  and (cast(:branchId as bigint) is null or p.branch_id = :branchId)
                group by gt.uuid, gt.code
                order by weight desc
                """, new MapSqlParameterSource("branchId", branchId),
                (rs, n) -> new StockRow(new StockSlice(rs.getObject("uuid", UUID.class), rs.getString("code"),
                        rs.getLong("items"), rs.getBigDecimal("weight")), rs.getBigDecimal("cost")));
    }

    public List<RecentInvoice> latestInvoices(Long branchId, LocalDate from, LocalDate to, int limit) {
        return jdbc.query("""
                select i.uuid, i.invoice_no, i.invoice_date, i.transaction_time,
                       coalesce(nullif(i.employee_name, ''), i.staff_name) as employee, i.sell_amount, i.buy_amount
                from sales.invoices i
                where """ + SETTLED_IN_PERIOD + """
                order by i.invoice_date desc, i.transaction_time desc nulls last, i.invoice_no desc
                limit :limit
                """, period(branchId, from, to).addValue("limit", limit),
                (rs, n) -> {
                    Time time = rs.getTime("transaction_time");
                    return new RecentInvoice(rs.getObject("uuid", UUID.class), rs.getString("invoice_no"),
                            rs.getObject("invoice_date", LocalDate.class), time == null ? null : time.toLocalTime(),
                            rs.getString("employee"), rs.getBigDecimal("sell_amount"), rs.getBigDecimal("buy_amount"));
                });
    }

    /** Có tuổi vàng (chưa xóa) mang uuid này không. */
    public boolean goldTypeExists(UUID goldTypeId) {
        Boolean found = jdbc.queryForObject(
                "select exists(select 1 from catalog.gold_types where uuid = :id and deleted_at is null)",
                new MapSqlParameterSource("id", goldTypeId), Boolean.class);
        return Boolean.TRUE.equals(found);
    }

    /** Giá lẻ có hiệu lực trong [from, toExclusive) (from null = từ đầu), cũ trước; bỏ mốc chưa có giá. */
    public List<GoldPriceSeries.Point> prices(UUID goldTypeId, OffsetDateTime from, OffsetDateTime toExclusive) {
        return jdbc.query("""
                select gp.effective_at, gp.retail_buy_price, gp.retail_sell_price
                from catalog.gold_prices gp join catalog.gold_types gt on gt.id = gp.gold_type_id
                where gt.uuid = :id and greatest(gp.retail_buy_price, gp.retail_sell_price) > 0
                  and (cast(:from as timestamptz) is null or gp.effective_at >= :from)
                  and gp.effective_at < :to
                order by gp.effective_at
                """, new MapSqlParameterSource("id", goldTypeId).addValue("from", from).addValue("to", toExclusive),
                (rs, n) -> new GoldPriceSeries.Point(rs.getObject("effective_at", OffsetDateTime.class),
                        rs.getBigDecimal("retail_buy_price"), rs.getBigDecimal("retail_sell_price")));
    }

    /** Mốc giá gần nhất trước `before`. */
    public Optional<GoldPriceSeries.Point> lastPriceBefore(UUID goldTypeId, OffsetDateTime before) {
        return jdbc.query("""
                select gp.effective_at, gp.retail_buy_price, gp.retail_sell_price
                from catalog.gold_prices gp join catalog.gold_types gt on gt.id = gp.gold_type_id
                where gt.uuid = :id and greatest(gp.retail_buy_price, gp.retail_sell_price) > 0
                  and gp.effective_at < :before
                order by gp.effective_at desc
                limit 1
                """, new MapSqlParameterSource("id", goldTypeId).addValue("before", before),
                (rs, n) -> new GoldPriceSeries.Point(rs.getObject("effective_at", OffsetDateTime.class),
                        rs.getBigDecimal("retail_buy_price"), rs.getBigDecimal("retail_sell_price")))
                .stream().findFirst();
    }
}
