package vn.futurix.gold.features.overview.services;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.futurix.gold.exceptions.ApiException;
import vn.futurix.gold.features.organization.repositories.BranchRepository;
import vn.futurix.gold.features.overview.dtos.GoldPriceSeries;
import vn.futurix.gold.features.overview.dtos.OverviewResponse;
import vn.futurix.gold.features.overview.dtos.OverviewResponse.Bucket;
import vn.futurix.gold.features.overview.dtos.OverviewResponse.Revenue;
import vn.futurix.gold.features.overview.dtos.OverviewResponse.Stock;
import vn.futurix.gold.features.overview.dtos.OverviewResponse.TopGroup;
import vn.futurix.gold.features.overview.repositories.OverviewRepository;
import vn.futurix.gold.features.overview.repositories.OverviewRepository.DayHour;
import vn.futurix.gold.features.overview.repositories.OverviewRepository.StockRow;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.YearMonth;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/** Trang Tổng quan: mọi số liệu cộng dồn ở đây (SQL), giao diện chỉ hiển thị. */
@Service
@RequiredArgsConstructor
public class OverviewService {

    private static final ZoneId ZONE = ZoneId.of("Asia/Bangkok");
    /** "Tất cả": không giới hạn mốc đầu. */
    private static final LocalDate EARLIEST = LocalDate.of(1900, 1, 1);
    private static final int TOP_GROUPS = 5;
    private static final int LATEST = 8;
    /** Kỳ dài hơn chừng này ngày thì doanh thu chia theo tháng. */
    private static final int MAX_DAY_BUCKETS = 90;
    private static final DateTimeFormatter DAY_LABEL = DateTimeFormatter.ofPattern("dd/MM");
    private static final DateTimeFormatter MONTH_LABEL = DateTimeFormatter.ofPattern("MM/yyyy");

    private final OverviewRepository repository;
    private final BranchRepository branchRepository;

    /** from null = từ đầu dữ liệu; to null = hôm nay. Đảo lại nếu from sau to. */
    @Transactional(readOnly = true)
    public OverviewResponse overview(UUID branchUuid, LocalDate from, LocalDate to) {
        Long branchId = branchId(branchUuid);
        LocalDate end = to != null ? to : LocalDate.now(ZONE);
        LocalDate start = from;
        if (start != null && start.isAfter(end)) {
            LocalDate swap = start;
            start = end;
            end = swap;
        }
        LocalDate queryFrom = start != null ? start : EARLIEST;

        List<DayHour> rows = repository.revenueByDayHour(branchId, queryFrom, end);
        return new OverviewResponse(
                start, end,
                repository.kpis(branchId, queryFrom, end),
                revenue(rows, start, end),
                topGroups(branchId, queryFrom, end),
                stock(branchId),
                repository.latestInvoices(branchId, queryFrom, end, LATEST));
    }

    /** Giá lẻ của tuổi vàng trong kỳ (kèm mốc gần nhất trước kỳ) và mức tăng/giảm giá bán ra. */
    @Transactional(readOnly = true)
    public GoldPriceSeries goldPrices(UUID goldTypeId, LocalDate from, LocalDate to) {
        if (!repository.goldTypeExists(goldTypeId)) throw ApiException.notFound("Không tìm thấy tuổi vàng");
        LocalDate end = to != null ? to : LocalDate.now(ZONE);
        OffsetDateTime start = from == null ? null : from.atStartOfDay(ZONE).toOffsetDateTime();
        OffsetDateTime endExclusive = end.plusDays(1).atStartOfDay(ZONE).toOffsetDateTime();

        List<GoldPriceSeries.Point> points = new ArrayList<>();
        if (start != null) {
            repository.lastPriceBefore(goldTypeId, start)
                    .ifPresent(p -> points.add(new GoldPriceSeries.Point(start, p.buy(), p.sell())));
        }
        points.addAll(repository.prices(goldTypeId, start, endExclusive));

        BigDecimal change = null;
        if (points.size() >= 2) {
            BigDecimal first = points.getFirst().sell();
            BigDecimal last = points.getLast().sell();
            if (first.signum() > 0) {
                change = last.subtract(first).multiply(BigDecimal.valueOf(100)).divide(first, 2, RoundingMode.HALF_UP);
            }
        }
        return new GoldPriceSeries(points, change);
    }

    /**
     * Mốc doanh thu, có cả mốc trống: kỳ 1 ngày theo 24 giờ, tới 90 ngày theo ngày, dài hơn theo tháng. "Tất cả" bắt đầu từ ngày có hóa đơn sớm nhất.
     */
    private static Revenue revenue(List<DayHour> rows, LocalDate from, LocalDate to) {
        LocalDate start = from != null ? from : rows.stream().map(DayHour::date).min(LocalDate::compareTo).orElse(to);
        long days = ChronoUnit.DAYS.between(start, to) + 1;
        String unit = start.equals(to) ? "hour" : days > MAX_DAY_BUCKETS ? "month" : "day";

        Map<String, Acc> buckets = new LinkedHashMap<>();
        switch (unit) {
            case "hour" -> {
                for (int h = 0; h < 24; h++) buckets.put(hourKey(h), new Acc(hourKey(h) + ":00"));
            }
            case "month" -> {
                for (YearMonth m = YearMonth.from(start); !m.isAfter(YearMonth.from(to)); m = m.plusMonths(1)) {
                    buckets.put(m.toString(), new Acc(m.format(MONTH_LABEL)));
                }
            }
            default -> {
                for (LocalDate d = start; !d.isAfter(to); d = d.plusDays(1)) {
                    buckets.put(d.toString(), new Acc(d.format(DAY_LABEL)));
                }
            }
        }
        for (DayHour row : rows) {
            String key = switch (unit) {
                case "hour" -> hourKey(row.hour());
                case "month" -> YearMonth.from(row.date()).toString();
                default -> row.date().toString();
            };
            Acc acc = buckets.get(key);
            if (acc == null) continue; // ngoài khung mốc (không xảy ra: mốc phủ cả kỳ)
            acc.value = acc.value.add(row.revenue());
            acc.invoices += row.invoices();
        }
        return new Revenue(unit, buckets.values().stream().map(a -> new Bucket(a.label, a.value, a.invoices)).toList());
    }

    private static String hourKey(int hour) {
        return String.format("%02d", hour);
    }

    private static final class Acc {
        final String label;
        BigDecimal value = BigDecimal.ZERO;
        long invoices;

        Acc(String label) {
            this.label = label;
        }
    }

    /** Top nhóm hàng (nhóm lá) theo số món bán. */
    private List<TopGroup> topGroups(Long branchId, LocalDate from, LocalDate to) {
        return repository.topGroups(branchId, from, to, TOP_GROUPS).stream()
                .map(s -> new TopGroup(s.uuid(), s.name(), s.qty(), s.revenue()))
                .toList();
    }

    private Stock stock(Long branchId) {
        List<StockRow> rows = repository.stockByGoldType(branchId);
        long items = rows.stream().mapToLong(r -> r.slice().items()).sum();
        BigDecimal weight = rows.stream().map(r -> r.slice().goldWeight()).reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal cost = rows.stream().map(StockRow::capitalCost).reduce(BigDecimal.ZERO, BigDecimal::add);
        return new Stock(items, weight, cost, rows.stream().map(StockRow::slice).toList());
    }

    private Long branchId(UUID branchUuid) {
        if (branchUuid == null) return null;
        return branchRepository.findByUuidAndDeletedAtIsNull(branchUuid)
                .orElseThrow(() -> ApiException.unprocessable("Chi nhánh không tồn tại hoặc đã bị xóa"))
                .getId();
    }
}
