package vn.futurix.gold.features.inventory.dtos;

import vn.futurix.gold.features.inventory.entities.WarehouseGroup;

import java.util.UUID;

/** Nhóm kho trả cho client (dùng chung cho mọi chi nhánh). */
public record WarehouseGroupResponse(UUID id, String code, String name, String description) {
    public static WarehouseGroupResponse of(WarehouseGroup g) {
        return new WarehouseGroupResponse(g.getUuid(), g.getCode(), g.getName(), g.getDescription());
    }
}
