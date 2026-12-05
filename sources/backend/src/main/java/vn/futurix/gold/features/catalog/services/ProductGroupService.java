package vn.futurix.gold.features.catalog.services;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.futurix.gold.common.util.Texts;
import vn.futurix.gold.exceptions.ApiException;
import vn.futurix.gold.features.auth.services.CurrentAccountService;
import vn.futurix.gold.features.catalog.dtos.ProductGroupRequest;
import vn.futurix.gold.features.catalog.dtos.ProductGroupResponse;
import vn.futurix.gold.features.catalog.entities.ProductGroup;
import vn.futurix.gold.features.catalog.enums.PricingMethod;
import vn.futurix.gold.features.catalog.repositories.ProductGroupRepository;
import vn.futurix.gold.features.catalog.repositories.ProductRepository;

import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

/**
 * Nhóm hàng nhiều cấp (catalog.product_groups), dùng chung cho mọi chi nhánh.
 * Quy tắc: mã duy nhất, không đổi sau khi lưu; không chuyển nhóm vào chính nó hay nhóm con của nó;
 * không xóa nhóm còn nhóm con hoặc hàng hóa.
 */
@Service
@RequiredArgsConstructor
public class ProductGroupService {

    private final ProductGroupRepository groupRepository;
    private final ProductRepository productRepository;
    private final GoldTypeService goldTypeService;
    private final CurrentAccountService currentAccount;

    @Transactional(readOnly = true)
    public List<ProductGroupResponse> list() {
        return groupRepository.findAllActive().stream().map(ProductGroupResponse::of).toList();
    }

    @Transactional
    public ProductGroupResponse create(ProductGroupRequest request) {
        String code = request.code().trim();
        if (groupRepository.existsByCodeAndDeletedAtIsNull(code)) {
            throw ApiException.conflict("Mã nhóm hàng '" + code + "' đã tồn tại");
        }
        ProductGroup parent = findParent(request.parentId());
        requireNoProducts(parent);
        ProductGroup group = new ProductGroup();
        group.setParent(parent);
        group.setCode(code);
        group.setSortOrder(groupRepository.maxSortOrder(parent == null ? null : parent.getId()) + 1);
        apply(group, request);
        group.createdBy(currentAccount.currentAccountId());
        return ProductGroupResponse.of(groupRepository.saveAndFlush(group));
    }

    /** Sửa thông tin và/hoặc chuyển sang nhóm cha khác; mã giữ nguyên. */
    @Transactional
    public ProductGroupResponse update(UUID id, ProductGroupRequest request) {
        ProductGroup group = find(id);
        if (!request.code().trim().equals(group.getCode())) {
            throw ApiException.unprocessable("Mã nhóm hàng đã lưu không được sửa");
        }
        ProductGroup parent = findParent(request.parentId());
        for (ProductGroup p = parent; p != null; p = p.getParent()) {
            if (p.getId().equals(group.getId())) {
                throw ApiException.unprocessable("Không thể chuyển nhóm vào chính nó hoặc nhóm con của nó");
            }
        }
        Long parentId = parent == null ? null : parent.getId();
        Long oldParentId = group.getParent() == null ? null : group.getParent().getId();
        if (parentId == null ? oldParentId != null : !parentId.equals(oldParentId)) {
            requireNoProducts(parent);
            group.setSortOrder(groupRepository.maxSortOrder(parentId) + 1);
        }
        group.setParent(parent);
        apply(group, request);
        group.setUpdatedBy(currentAccount.currentAccountId());
        return ProductGroupResponse.of(groupRepository.saveAndFlush(group));
    }

    /** Xóa mềm; nhóm phải trống (không nhóm con, không hàng hóa). */
    @Transactional
    public void delete(UUID id) {
        ProductGroup group = find(id);
        if (groupRepository.existsByParent_IdAndDeletedAtIsNull(group.getId())) {
            throw ApiException.unprocessable("Nhóm còn nhóm con, không thể xóa");
        }
        if (productRepository.existsByGroup_IdAndDeletedAtIsNull(group.getId())) {
            throw ApiException.unprocessable("Nhóm còn hàng hóa, hãy chuyển hàng sang nhóm khác trước");
        }
        group.softDelete(currentAccount.currentAccountId());
        groupRepository.saveAndFlush(group);
    }

    /** Nhóm chưa xóa. */
    public ProductGroup find(UUID id) {
        return groupRepository.findByUuidAndDeletedAtIsNull(id)
                .orElseThrow(() -> ApiException.notFound("Không tìm thấy nhóm hàng"));
    }

    /** id nội bộ của nhóm và mọi nhóm con cháu (lọc hàng theo nhóm). */
    @Transactional(readOnly = true)
    public Set<Long> subtreeIds(UUID id) {
        Long root = find(id).getId();
        List<ProductGroup> all = groupRepository.findAllActive();
        Set<Long> ids = new HashSet<>(Set.of(root));
        boolean grew = true;
        while (grew) {
            grew = false;
            for (ProductGroup g : all) {
                if (g.getParent() != null && ids.contains(g.getParent().getId()) && ids.add(g.getId())) {
                    grew = true;
                }
            }
        }
        return ids;
    }

    private void apply(ProductGroup group, ProductGroupRequest request) {
        group.setName(request.name().trim());
        String prefix = Texts.blankToNull(request.productCodePrefix());
        group.setProductCodePrefix(prefix == null ? null : prefix.toUpperCase());
        group.setPricingMethod(request.pricingMethod() != null ? request.pricingMethod() : PricingMethod.GOLD_WEIGHT);
        group.setDefaultGoldType(request.defaultGoldTypeId() == null ? null : goldTypeService.find(request.defaultGoldTypeId()));
        group.setDescription(Texts.blankToNull(request.description()));
    }

    /** Nhóm đã có hàng hóa thì không nhận nhóm con (hàng chỉ nằm ở nhóm lá). */
    private void requireNoProducts(ProductGroup parent) {
        if (parent != null && productRepository.existsByGroup_IdAndDeletedAtIsNull(parent.getId())) {
            throw ApiException.unprocessable("Nhóm '" + parent.getName() + "' đã có hàng hóa, không tạo được nhóm con");
        }
    }

    private ProductGroup findParent(UUID parentId) {
        if (parentId == null) {
            return null;
        }
        return groupRepository.findByUuidAndDeletedAtIsNull(parentId)
                .orElseThrow(() -> ApiException.unprocessable("Nhóm cha không tồn tại hoặc đã bị xóa"));
    }
}
