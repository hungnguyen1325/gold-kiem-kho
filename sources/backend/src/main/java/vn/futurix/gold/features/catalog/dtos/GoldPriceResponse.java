package vn.futurix.gold.features.catalog.dtos;

import vn.futurix.gold.features.catalog.entities.GoldPrice;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.Map;

/** Một mức giá (đồng / chỉ) của tuổi vàng. */
public record GoldPriceResponse(
        BigDecimal retailBuyPrice,
        BigDecimal retailSellPrice,
        BigDecimal wholesaleBuyPrice,
        BigDecimal wholesaleSellPrice,
        OffsetDateTime effectiveAt,
        /** Tên người nhập giá. */
        String createdBy
) {
    public static GoldPriceResponse of(GoldPrice p, Map<Long, String> names) {
        return new GoldPriceResponse(p.getRetailBuyPrice(), p.getRetailSellPrice(), p.getWholesaleBuyPrice(), p.getWholesaleSellPrice(),
                p.getEffectiveAt(), names.get(p.getCreatedBy()));
    }
}
