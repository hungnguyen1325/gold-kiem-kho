package vn.futurix.gold.features.catalog.dtos;

import vn.futurix.gold.features.catalog.entities.GoldType;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.Map;
import java.util.UUID;

/** Tuổi vàng kèm giá hiện tại (null = chưa có giá). */
public record GoldTypeResponse(
        UUID id,
        String code,
        String name,
        BigDecimal purity,
        int sortOrder,
        boolean active,
        GoldPriceResponse price,
        OffsetDateTime createdAt,
        String createdBy,
        OffsetDateTime updatedAt,
        String updatedBy
) {
    public static GoldTypeResponse of(GoldType t, GoldPriceResponse price, Map<Long, String> names) {
        return new GoldTypeResponse(t.getUuid(), t.getCode(), t.getName(), t.getPurity(), t.getSortOrder(), Boolean.TRUE.equals(t.getIsActive()), price,
                t.getCreatedAt(), names.get(t.getCreatedBy()), t.getUpdatedAt(), names.get(t.getUpdatedBy()));
    }
}
