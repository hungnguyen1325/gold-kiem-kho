package vn.futurix.gold.features.catalog.dtos;

import vn.futurix.gold.features.catalog.entities.ProductGroup;
import vn.futurix.gold.features.catalog.enums.PricingMethod;

import java.util.UUID;

/** Nhóm hàng, dạng phẳng; cây dựng theo parentId. */
public record ProductGroupResponse(
        UUID id,
        UUID parentId,
        String code,
        String name,
        String productCodePrefix,
        PricingMethod pricingMethod,
        UUID defaultGoldTypeId,
        int sortOrder,
        String description
) {
    public static ProductGroupResponse of(ProductGroup g) {
        return new ProductGroupResponse(g.getUuid(), g.getParent() == null ? null : g.getParent().getUuid(), g.getCode(), g.getName(),
                g.getProductCodePrefix(), g.getPricingMethod(), g.getDefaultGoldType() == null ? null : g.getDefaultGoldType().getUuid(),
                g.getSortOrder(), g.getDescription());
    }
}
