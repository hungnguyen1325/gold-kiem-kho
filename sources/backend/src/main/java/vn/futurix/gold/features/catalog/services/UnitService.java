package vn.futurix.gold.features.catalog.services;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.futurix.gold.exceptions.ApiException;
import vn.futurix.gold.features.auth.services.CurrentAccountService;
import vn.futurix.gold.features.catalog.dtos.UnitRequest;
import vn.futurix.gold.features.catalog.dtos.UnitResponse;
import vn.futurix.gold.features.catalog.entities.Unit;
import vn.futurix.gold.features.catalog.repositories.ProductRepository;
import vn.futurix.gold.features.catalog.repositories.UnitRepository;

import java.util.List;
import java.util.UUID;

/** Đơn vị tính (catalog.units). Mã duy nhất, không đổi sau khi lưu; không xóa đơn vị đang có hàng dùng. */
@Service
@RequiredArgsConstructor
public class UnitService {

    private final UnitRepository unitRepository;
    private final ProductRepository productRepository;
    private final CurrentAccountService currentAccount;

    @Transactional(readOnly = true)
    public List<UnitResponse> list() {
        return unitRepository.findByDeletedAtIsNullOrderBySortOrderAscNameAsc().stream().map(UnitResponse::of).toList();
    }

    @Transactional
    public UnitResponse create(UnitRequest request) {
        String code = request.code().trim();
        if (unitRepository.existsByCodeAndDeletedAtIsNull(code)) {
            throw ApiException.conflict("Mã đơn vị '" + code + "' đã tồn tại");
        }
        Unit unit = new Unit();
        unit.setCode(code);
        unit.setName(request.name().trim());
        unit.setSortOrder(request.sortOrder() != null ? request.sortOrder() : unitRepository.maxSortOrder() + 1);
        unit.setIsActive(request.active() == null || request.active());
        unit.createdBy(currentAccount.currentAccountId());
        return UnitResponse.of(unitRepository.saveAndFlush(unit));
    }

    @Transactional
    public UnitResponse update(UUID id, UnitRequest request) {
        Unit unit = find(id);
        if (!request.code().trim().equals(unit.getCode())) {
            throw ApiException.unprocessable("Mã đơn vị đã lưu không được sửa");
        }
        unit.setName(request.name().trim());
        if (request.sortOrder() != null) {
            unit.setSortOrder(request.sortOrder());
        }
        if (request.active() != null) {
            unit.setIsActive(request.active());
        }
        unit.setUpdatedBy(currentAccount.currentAccountId());
        return UnitResponse.of(unitRepository.saveAndFlush(unit));
    }

    @Transactional
    public void delete(UUID id) {
        Unit unit = find(id);
        if (productRepository.existsByUnit_IdAndDeletedAtIsNull(unit.getId())) {
            throw ApiException.unprocessable("Đơn vị '" + unit.getName() + "' đang được hàng hóa dùng, hãy ngừng dùng thay vì xóa");
        }
        unit.softDelete(currentAccount.currentAccountId());
        unitRepository.saveAndFlush(unit);
    }

    /** Đơn vị chưa xóa (dùng khi gán cho hàng hóa). */
    public Unit find(UUID id) {
        return unitRepository.findByUuidAndDeletedAtIsNull(id)
                .orElseThrow(() -> ApiException.notFound("Không tìm thấy đơn vị tính"));
    }
}
