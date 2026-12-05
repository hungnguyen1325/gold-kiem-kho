package vn.futurix.gold.features.partner.services;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.futurix.gold.common.util.Texts;
import vn.futurix.gold.exceptions.ApiException;
import vn.futurix.gold.features.auth.services.AccountNameService;
import vn.futurix.gold.features.auth.services.CurrentAccountService;
import vn.futurix.gold.features.organization.entities.Branch;
import vn.futurix.gold.features.organization.repositories.BranchRepository;
import vn.futurix.gold.features.catalog.repositories.ProductRepository;
import vn.futurix.gold.features.partner.dtos.SupplierRequest;
import vn.futurix.gold.features.partner.dtos.SupplierResponse;
import vn.futurix.gold.features.partner.entities.Supplier;
import vn.futurix.gold.features.partner.repositories.SupplierRepository;

import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Stream;

/**
 * Nhà cung cấp (partner.suppliers). Thuộc một chi nhánh; chi nhánh và mã không đổi sau khi lưu;
 * mã duy nhất trong chi nhánh; nhóm dùng chung; còn hàng nhập từ nhà cung cấp thì không xóa được.
 */
@Service
@RequiredArgsConstructor
public class SupplierService {

    private final SupplierRepository supplierRepository;
    private final SupplierGroupService groupService;
    private final ProductRepository productRepository;
    private final BranchRepository branchRepository;
    private final CurrentAccountService currentAccount;
    private final AccountNameService accountNames;

    @Transactional(readOnly = true)
    public List<SupplierResponse> search(UUID branchId, String keyword) {
        Long branch = branchId == null ? null : findBranch(branchId).getId();
        return toResponses(supplierRepository.search(branch, Texts.likePattern(keyword)));
    }

    @Transactional(readOnly = true)
    public SupplierResponse get(UUID id) {
        return toResponses(List.of(find(id))).getFirst();
    }

    @Transactional
    public SupplierResponse create(SupplierRequest request) {
        Branch branch = findBranch(request.branchId());
        String code = request.code().trim().toUpperCase();
        if (supplierRepository.existsByBranch_IdAndCodeAndDeletedAtIsNull(branch.getId(), code)) {
            throw ApiException.conflict("Mã nhà cung cấp '" + code + "' đã có trong chi nhánh này");
        }
        Supplier supplier = new Supplier();
        supplier.setBranch(branch);
        supplier.setCode(code);
        apply(supplier, request);
        supplier.setIsActive(request.active() == null || request.active());
        supplier.createdBy(currentAccount.currentAccountId());
        return toResponses(List.of(supplierRepository.saveAndFlush(supplier))).getFirst();
    }

    /** Chi nhánh và mã giữ nguyên: gửi giá trị khác giá trị đã lưu bị từ chối. */
    @Transactional
    public SupplierResponse update(UUID id, SupplierRequest request) {
        Supplier supplier = find(id);
        if (!request.branchId().equals(supplier.getBranch().getUuid())) {
            throw ApiException.unprocessable("Không thể chuyển nhà cung cấp sang chi nhánh khác");
        }
        if (!request.code().trim().equalsIgnoreCase(supplier.getCode())) {
            throw ApiException.unprocessable("Mã nhà cung cấp đã lưu không được sửa");
        }
        if (request.active() != null) {
            supplier.setIsActive(request.active());
        }
        apply(supplier, request);
        supplier.setUpdatedBy(currentAccount.currentAccountId());
        return toResponses(List.of(supplierRepository.saveAndFlush(supplier))).getFirst();
    }

    /** Xóa mềm; không xóa khi còn hàng ghi nhà cung cấp này. */
    @Transactional
    public void delete(UUID id) {
        Supplier supplier = find(id);
        if (productRepository.existsBySupplier_IdAndDeletedAtIsNull(supplier.getId())) {
            throw ApiException.unprocessable("Nhà cung cấp '" + supplier.getName() + "' đã có hàng nhập, không xóa được; hãy ngừng giao dịch");
        }
        supplier.softDelete(currentAccount.currentAccountId());
        supplierRepository.saveAndFlush(supplier);
    }

    private void apply(Supplier s, SupplierRequest r) {
        s.setGroup(groupService.findOptional(r.groupId()));
        s.setName(r.name().trim());
        s.setContactPerson(Texts.blankToNull(r.contactPerson()));
        s.setPhone(Texts.blankToNull(r.phone()));
        s.setEmail(Texts.blankToNull(r.email()));
        s.setAddress(Texts.blankToNull(r.address()));
        s.setTaxCode(Texts.blankToNull(r.taxCode()));
        s.setNote(Texts.blankToNull(r.note()));
    }

    private List<SupplierResponse> toResponses(List<Supplier> suppliers) {
        Map<Long, String> names = accountNames.namesOf(
                suppliers.stream().flatMap(s -> Stream.of(s.getCreatedBy(), s.getUpdatedBy())).toList());
        return suppliers.stream().map(s -> SupplierResponse.of(s, names)).toList();
    }

    private Supplier find(UUID id) {
        return supplierRepository.findByUuidAndDeletedAtIsNull(id)
                .orElseThrow(() -> ApiException.notFound("Không tìm thấy nhà cung cấp"));
    }

    private Branch findBranch(UUID id) {
        return branchRepository.findByUuidAndDeletedAtIsNull(id)
                .orElseThrow(() -> ApiException.unprocessable("Chi nhánh không tồn tại hoặc đã bị xóa"));
    }
}
