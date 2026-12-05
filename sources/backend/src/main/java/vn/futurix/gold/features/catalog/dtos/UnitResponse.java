package vn.futurix.gold.features.catalog.dtos;

import vn.futurix.gold.features.catalog.entities.Unit;

import java.util.UUID;

/** Đơn vị tính trả cho client. */
public record UnitResponse(UUID id, String code, String name, int sortOrder, boolean active) {
    public static UnitResponse of(Unit u) {
        return new UnitResponse(u.getUuid(), u.getCode(), u.getName(), u.getSortOrder(), Boolean.TRUE.equals(u.getIsActive()));
    }
}
