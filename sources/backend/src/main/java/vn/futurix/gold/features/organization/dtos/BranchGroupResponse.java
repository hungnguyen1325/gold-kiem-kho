package vn.futurix.gold.features.organization.dtos;

import vn.futurix.gold.features.organization.entities.BranchGroup;

import java.util.UUID;

/** Nhóm chi nhánh dạng phẳng (client tự dựng cây theo parentId). */
public record BranchGroupResponse(
        UUID id,
        /** uuid nhóm cha; null = nhóm gốc. */
        UUID parentId,
        String name,
        int sortOrder
) {
    public static BranchGroupResponse of(BranchGroup g) {
        return new BranchGroupResponse(g.getUuid(), g.getParent() == null ? null : g.getParent().getUuid(),
                g.getName(), g.getSortOrder());
    }
}
