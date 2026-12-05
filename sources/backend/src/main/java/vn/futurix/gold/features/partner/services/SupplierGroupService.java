package vn.futurix.gold.features.partner.services;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.futurix.gold.common.util.Texts;
import vn.futurix.gold.exceptions.ApiException;
import vn.futurix.gold.features.auth.services.CurrentAccountService;
import vn.futurix.gold.features.partner.dtos.PartnerGroupRequest;
import vn.futurix.gold.features.partner.dtos.PartnerGroupResponse;
import vn.futurix.gold.features.partner.entities.SupplierGroup;
import vn.futurix.gold.features.partner.repositories.SupplierGroupRepository;
import vn.futurix.gold.features.partner.repositories.SupplierRepository;

import java.util.List;
import java.util.UUID;

/** Nhóm nhà cung cấp (dùng chung cho mọi chi nhánh). Mã duy nhất, không đổi sau khi lưu; không xóa nhóm còn nhà cung cấp. */
@Service
@RequiredArgsConstructor
public class SupplierGroupService {

    private final SupplierGroupRepository groupRepository;
    private final SupplierRepository supplierRepository;
    private final CurrentAccountService currentAccount;

    @Transactional(readOnly = true)
    public List<PartnerGroupResponse> list() {
        return groupRepository.findByDeletedAtIsNullOrderByNameAsc().stream().map(PartnerGroupResponse::of).toList();
    }

    @Transactional
    public PartnerGroupResponse create(PartnerGroupRequest request) {
        String code = request.code().trim();
        if (groupRepository.existsByCodeAndDeletedAtIsNull(code)) {
            throw ApiException.conflict("Mã nhóm '" + code + "' đã tồn tại");
        }
        SupplierGroup group = new SupplierGroup();
        group.setCode(code);
        group.setName(request.name().trim());
        group.setDescription(Texts.blankToNull(request.description()));
        group.createdBy(currentAccount.currentAccountId());
        return PartnerGroupResponse.of(groupRepository.saveAndFlush(group));
    }

    /** Sửa tên và mô tả; mã giữ nguyên. */
    @Transactional
    public PartnerGroupResponse update(UUID id, PartnerGroupRequest request) {
        SupplierGroup group = find(id);
        if (!request.code().trim().equals(group.getCode())) {
            throw ApiException.unprocessable("Mã nhóm đã lưu không được sửa");
        }
        group.setName(request.name().trim());
        group.setDescription(Texts.blankToNull(request.description()));
        group.setUpdatedBy(currentAccount.currentAccountId());
        return PartnerGroupResponse.of(groupRepository.saveAndFlush(group));
    }

    @Transactional
    public void delete(UUID id) {
        SupplierGroup group = find(id);
        if (supplierRepository.existsByGroup_IdAndDeletedAtIsNull(group.getId())) {
            throw ApiException.unprocessable("Nhóm còn nhà cung cấp, hãy chuyển sang nhóm khác trước");
        }
        group.softDelete(currentAccount.currentAccountId());
        groupRepository.saveAndFlush(group);
    }

    /** Nhóm chưa xóa; null khi không chọn nhóm. */
    public SupplierGroup findOptional(UUID id) {
        if (id == null) {
            return null;
        }
        return groupRepository.findByUuidAndDeletedAtIsNull(id)
                .orElseThrow(() -> ApiException.unprocessable("Nhóm nhà cung cấp không tồn tại hoặc đã bị xóa"));
    }

    private SupplierGroup find(UUID id) {
        return groupRepository.findByUuidAndDeletedAtIsNull(id)
                .orElseThrow(() -> ApiException.notFound("Không tìm thấy nhóm nhà cung cấp"));
    }
}
