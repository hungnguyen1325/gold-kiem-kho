package vn.futurix.gold.features.organization.dtos;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.util.UUID;

/** Tạo / sửa nhóm chi nhánh. Sửa với parentId khác = chuyển nhóm sang nhóm cha mới. */
public record BranchGroupRequest(
        /** uuid nhóm cha; bỏ trống = nhóm gốc. */
        UUID parentId,

        @NotBlank(message = "Vui lòng nhập tên nhóm")
        @Size(max = 255, message = "Tên nhóm tối đa 255 ký tự")
        String name
) {
}
