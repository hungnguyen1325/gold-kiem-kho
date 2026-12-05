package vn.futurix.gold.features.organization.services;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.futurix.gold.exceptions.ApiException;
import vn.futurix.gold.features.auth.services.CurrentAccountService;
import vn.futurix.gold.features.organization.dtos.BranchGroupRequest;
import vn.futurix.gold.features.organization.dtos.BranchGroupResponse;
import vn.futurix.gold.features.organization.entities.BranchGroup;
import vn.futurix.gold.features.organization.repositories.BranchGroupRepository;
import vn.futurix.gold.features.organization.repositories.BranchRepository;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

/**
 * Nhóm chi nhánh nhiều cấp (organization.branch_groups).
 * Quy tắc: tên không trùng trong cùng nhóm cha; không chuyển nhóm vào chính nó hay nhóm con của nó;
 * không xóa nhóm còn nhóm con hoặc chi nhánh.
 */
@Service
@RequiredArgsConstructor
public class BranchGroupService {

    private final BranchGroupRepository groupRepository;
    private final BranchRepository branchRepository;
    private final CurrentAccountService currentAccount;

    @Transactional(readOnly = true)
    public List<BranchGroupResponse> list() {
        return groupRepository.findAllActive().stream().map(BranchGroupResponse::of).toList();
    }

    @Transactional
    public BranchGroupResponse create(BranchGroupRequest request) {
        BranchGroup parent = findParent(request.parentId());
        String name = request.name().trim();
        Long parentId = parent == null ? null : parent.getId();
        if (groupRepository.existsSiblingName(parentId, name, null)) {
            throw ApiException.conflict("Nhóm '" + name + "' đã có trong nhóm này");
        }
        Long userId = currentAccount.currentAccountId();
        BranchGroup group = new BranchGroup();
        group.setParent(parent);
        group.setName(name);
        group.setSortOrder(groupRepository.maxSortOrder(parentId) + 1);
        group.setCreatedBy(userId);
        group.setUpdatedBy(userId);
        return BranchGroupResponse.of(groupRepository.saveAndFlush(group));
    }

    /** Đổi tên và/hoặc chuyển sang nhóm cha khác. */
    @Transactional
    public BranchGroupResponse update(UUID id, BranchGroupRequest request) {
        BranchGroup group = find(id);
        BranchGroup parent = findParent(request.parentId());
        for (BranchGroup p = parent; p != null; p = p.getParent()) {
            if (p.getId().equals(group.getId())) {
                throw ApiException.unprocessable("Không thể chuyển nhóm vào chính nó hoặc nhóm con của nó");
            }
        }
        String name = request.name().trim();
        Long parentId = parent == null ? null : parent.getId();
        if (groupRepository.existsSiblingName(parentId, name, group.getId())) {
            throw ApiException.conflict("Nhóm '" + name + "' đã có trong nhóm này");
        }
        boolean moved = parent == null ? group.getParent() != null
                : group.getParent() == null || !group.getParent().getId().equals(parentId);
        if (moved) {
            group.setSortOrder(groupRepository.maxSortOrder(parentId) + 1);
        }
        group.setParent(parent);
        group.setName(name);
        group.setUpdatedBy(currentAccount.currentAccountId());
        return BranchGroupResponse.of(groupRepository.saveAndFlush(group));
    }

    /** Xóa mềm; nhóm phải trống (không nhóm con, không chi nhánh). */
    @Transactional
    public void delete(UUID id) {
        BranchGroup group = find(id);
        if (groupRepository.existsByParent_IdAndDeletedAtIsNull(group.getId())) {
            throw ApiException.unprocessable("Nhóm còn nhóm con, không thể xóa");
        }
        if (branchRepository.existsByGroup_IdAndDeletedAtIsNull(group.getId())) {
            throw ApiException.unprocessable("Nhóm còn chi nhánh, hãy chuyển chi nhánh sang nhóm khác trước");
        }
        Long userId = currentAccount.currentAccountId();
        group.setDeletedAt(OffsetDateTime.now());
        group.setDeletedBy(userId);
        group.setUpdatedBy(userId);
        groupRepository.saveAndFlush(group);
    }

    private BranchGroup find(UUID id) {
        return groupRepository.findByUuidAndDeletedAtIsNull(id)
                .orElseThrow(() -> ApiException.notFound("Không tìm thấy nhóm chi nhánh"));
    }

    private BranchGroup findParent(UUID parentId) {
        if (parentId == null) {
            return null;
        }
        return groupRepository.findByUuidAndDeletedAtIsNull(parentId)
                .orElseThrow(() -> ApiException.unprocessable("Nhóm cha không tồn tại hoặc đã bị xóa"));
    }
}
