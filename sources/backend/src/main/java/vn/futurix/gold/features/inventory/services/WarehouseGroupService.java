package vn.futurix.gold.features.inventory.services;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.futurix.gold.exceptions.ApiException;
import vn.futurix.gold.features.auth.services.CurrentAccountService;
import vn.futurix.gold.features.inventory.dtos.WarehouseGroupRequest;
import vn.futurix.gold.features.inventory.dtos.WarehouseGroupResponse;
import vn.futurix.gold.features.inventory.entities.WarehouseGroup;
import vn.futurix.gold.features.inventory.repositories.WarehouseGroupRepository;
import vn.futurix.gold.features.inventory.repositories.WarehouseRepository;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

/**
 * Nhóm kho (inventory.warehouse_groups), một cấp, dùng chung cho mọi chi nhánh.
 * Quy tắc: mã duy nhất toàn hệ thống và không đổi sau khi lưu; không xóa nhóm còn kho (ở bất kỳ chi nhánh nào).
 */
@Service
@RequiredArgsConstructor
public class WarehouseGroupService {

    private final WarehouseGroupRepository groupRepository;
    private final WarehouseRepository warehouseRepository;
    private final CurrentAccountService currentAccount;

    @Transactional(readOnly = true)
    public List<WarehouseGroupResponse> list() {
        return groupRepository.findByDeletedAtIsNullOrderByNameAsc().stream().map(WarehouseGroupResponse::of).toList();
    }

    @Transactional
    public WarehouseGroupResponse create(WarehouseGroupRequest request) {
        String code = request.code().trim();
        if (groupRepository.existsByCodeAndDeletedAtIsNull(code)) {
            throw ApiException.conflict("Mã nhóm kho '" + code + "' đã tồn tại");
        }
        Long userId = currentAccount.currentAccountId();
        WarehouseGroup group = new WarehouseGroup();
        group.setCode(code);
        group.setName(request.name().trim());
        group.setDescription(blankToNull(request.description()));
        group.setCreatedBy(userId);
        group.setUpdatedBy(userId);
        return WarehouseGroupResponse.of(groupRepository.saveAndFlush(group));
    }

    /** Sửa tên và mô tả; mã giữ nguyên. */
    @Transactional
    public WarehouseGroupResponse update(UUID id, WarehouseGroupRequest request) {
        WarehouseGroup group = find(id);
        if (!request.code().trim().equals(group.getCode())) {
            throw ApiException.unprocessable("Mã nhóm kho đã lưu không được sửa");
        }
        group.setName(request.name().trim());
        group.setDescription(blankToNull(request.description()));
        group.setUpdatedBy(currentAccount.currentAccountId());
        return WarehouseGroupResponse.of(groupRepository.saveAndFlush(group));
    }

    /** Xóa mềm; nhóm phải trống. */
    @Transactional
    public void delete(UUID id) {
        WarehouseGroup group = find(id);
        if (warehouseRepository.existsByGroup_IdAndDeletedAtIsNull(group.getId())) {
            throw ApiException.unprocessable("Nhóm còn kho, hãy chuyển kho sang nhóm khác trước");
        }
        Long userId = currentAccount.currentAccountId();
        group.setDeletedAt(OffsetDateTime.now());
        group.setDeletedBy(userId);
        group.setUpdatedBy(userId);
        groupRepository.saveAndFlush(group);
    }

    private WarehouseGroup find(UUID id) {
        return groupRepository.findByUuidAndDeletedAtIsNull(id)
                .orElseThrow(() -> ApiException.notFound("Không tìm thấy nhóm kho"));
    }

    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}
