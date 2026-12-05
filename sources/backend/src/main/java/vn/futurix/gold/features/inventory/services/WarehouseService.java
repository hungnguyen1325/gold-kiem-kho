package vn.futurix.gold.features.inventory.services;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.futurix.gold.exceptions.ApiException;
import vn.futurix.gold.features.auth.services.AccountNameService;
import vn.futurix.gold.features.auth.services.CurrentAccountService;
import vn.futurix.gold.features.inventory.dtos.WarehouseRequest;
import vn.futurix.gold.features.inventory.dtos.WarehouseResponse;
import vn.futurix.gold.features.inventory.entities.Warehouse;
import vn.futurix.gold.features.inventory.entities.WarehouseGroup;
import vn.futurix.gold.features.inventory.repositories.WarehouseGroupRepository;
import vn.futurix.gold.features.inventory.repositories.WarehouseRepository;
import vn.futurix.gold.features.organization.entities.Branch;
import vn.futurix.gold.features.organization.repositories.BranchRepository;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Stream;

/**
 * Kho, quầy (inventory.warehouses).
 * Quy tắc: kho thuộc một chi nhánh, chi nhánh và mã không đổi sau khi lưu; mã duy nhất trong chi nhánh;
 * nhóm kho dùng chung cho mọi chi nhánh; kho còn hàng tồn không xóa được.
 */
@Service
@RequiredArgsConstructor
public class WarehouseService {

    private final WarehouseRepository warehouseRepository;
    private final WarehouseGroupRepository groupRepository;
    private final BranchRepository branchRepository;
    private final CurrentAccountService currentAccount;
    private final AccountNameService accountNames;

    @Transactional(readOnly = true)
    public List<WarehouseResponse> search(UUID branchId, String keyword, Boolean active) {
        Long branch = branchId == null ? null : findBranch(branchId).getId();
        String pattern = keyword == null || keyword.isBlank() ? null : "%" + keyword.trim().toLowerCase(Locale.ROOT) + "%";
        return toResponses(warehouseRepository.search(branch, pattern, active));
    }

    @Transactional(readOnly = true)
    public WarehouseResponse get(UUID id) {
        return toResponse(find(id));
    }

    @Transactional
    public WarehouseResponse create(WarehouseRequest request) {
        Branch branch = findBranch(request.branchId());
        String code = request.code().trim();
        if (warehouseRepository.existsByBranch_IdAndCodeAndDeletedAtIsNull(branch.getId(), code)) {
            throw ApiException.conflict("Mã kho '" + code + "' đã có trong chi nhánh này");
        }
        Long userId = currentAccount.currentAccountId();

        Warehouse warehouse = new Warehouse();
        warehouse.setBranch(branch);
        warehouse.setCode(code);
        apply(warehouse, request);
        warehouse.setIsActive(request.active() == null || request.active());
        warehouse.setCreatedBy(userId);
        warehouse.setUpdatedBy(userId);
        return toResponse(warehouseRepository.saveAndFlush(warehouse));
    }

    /** Chi nhánh và mã giữ nguyên: gửi giá trị khác giá trị đã lưu bị từ chối. */
    @Transactional
    public WarehouseResponse update(UUID id, WarehouseRequest request) {
        Warehouse warehouse = find(id);
        if (!request.branchId().equals(warehouse.getBranch().getUuid())) {
            throw ApiException.unprocessable("Không thể chuyển kho sang chi nhánh khác");
        }
        if (!request.code().trim().equals(warehouse.getCode())) {
            throw ApiException.unprocessable("Mã kho đã lưu không được sửa");
        }
        if (request.active() != null) {
            warehouse.setIsActive(request.active());
        }
        apply(warehouse, request);
        warehouse.setUpdatedBy(currentAccount.currentAccountId());
        return toResponse(warehouseRepository.saveAndFlush(warehouse));
    }

    /** Xóa mềm. */
    @Transactional
    public void delete(UUID id) {
        Warehouse warehouse = find(id);
        if (warehouseRepository.hasStock(warehouse.getId())) {
            throw ApiException.unprocessable("Kho '" + warehouse.getName() + "' còn hàng tồn, hãy chuyển hàng sang kho khác trước");
        }
        Long userId = currentAccount.currentAccountId();
        warehouse.setDeletedAt(OffsetDateTime.now());
        warehouse.setDeletedBy(userId);
        warehouse.setUpdatedBy(userId);
        warehouseRepository.saveAndFlush(warehouse);
    }

    private WarehouseResponse toResponse(Warehouse warehouse) {
        return toResponses(List.of(warehouse)).getFirst();
    }

    /** Kèm tên người tạo / người sửa, tra một lần cho cả danh sách. */
    private List<WarehouseResponse> toResponses(List<Warehouse> warehouses) {
        Map<Long, String> names = accountNames.namesOf(
                warehouses.stream().flatMap(w -> Stream.of(w.getCreatedBy(), w.getUpdatedBy())).toList());
        return warehouses.stream().map(w -> WarehouseResponse.of(w, names)).toList();
    }

    private Warehouse find(UUID id) {
        return warehouseRepository.findByUuidAndDeletedAtIsNull(id)
                .orElseThrow(() -> ApiException.notFound("Không tìm thấy kho"));
    }

    private Branch findBranch(UUID id) {
        return branchRepository.findByUuidAndDeletedAtIsNull(id)
                .orElseThrow(() -> ApiException.unprocessable("Chi nhánh không tồn tại hoặc đã bị xóa"));
    }

    /** Các trường sửa được (trừ chi nhánh và mã). */
    private void apply(Warehouse warehouse, WarehouseRequest request) {
        warehouse.setGroup(findGroup(request.groupId()));
        warehouse.setName(request.name().trim());
        warehouse.setAddress(blankToNull(request.address()));
        warehouse.setDescription(blankToNull(request.description()));
    }

    private WarehouseGroup findGroup(UUID groupId) {
        if (groupId == null) {
            return null;
        }
        return groupRepository.findByUuidAndDeletedAtIsNull(groupId)
                .orElseThrow(() -> ApiException.unprocessable("Nhóm kho không tồn tại hoặc đã bị xóa"));
    }

    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}
