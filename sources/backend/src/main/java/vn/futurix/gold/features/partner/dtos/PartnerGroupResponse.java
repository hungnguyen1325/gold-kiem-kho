package vn.futurix.gold.features.partner.dtos;

import vn.futurix.gold.features.partner.entities.CustomerGroup;
import vn.futurix.gold.features.partner.entities.SupplierGroup;

import java.util.UUID;

/** Nhóm khách hàng / nhà cung cấp trả cho client. */
public record PartnerGroupResponse(UUID id, String code, String name, String description) {
    public static PartnerGroupResponse of(CustomerGroup g) {
        return new PartnerGroupResponse(g.getUuid(), g.getCode(), g.getName(), g.getDescription());
    }

    public static PartnerGroupResponse of(SupplierGroup g) {
        return new PartnerGroupResponse(g.getUuid(), g.getCode(), g.getName(), g.getDescription());
    }
}
