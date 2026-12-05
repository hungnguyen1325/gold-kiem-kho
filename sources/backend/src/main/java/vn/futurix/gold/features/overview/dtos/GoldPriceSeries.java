package vn.futurix.gold.features.overview.dtos;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.List;

/**
 * Giá lẻ của một tuổi vàng trong kỳ, cũ trước. Có thêm mốc giá gần nhất trước kỳ (đặt ở đầu kỳ)
 * để đường giá không bị cắt. changePercent: giá bán ra cuối so với đầu kỳ (null nếu dưới 2 mốc).
 */
public record GoldPriceSeries(List<Point> points, BigDecimal changePercent) {

    public record Point(OffsetDateTime at, BigDecimal buy, BigDecimal sell) {
    }
}
