package vn.futurix.gold.features.organization.services;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.futurix.gold.exceptions.ApiException;
import vn.futurix.gold.features.auth.services.AccountNameService;
import vn.futurix.gold.features.auth.services.CurrentAccountService;
import vn.futurix.gold.features.organization.dtos.BranchRequest;
import vn.futurix.gold.features.organization.dtos.BranchResponse;
import vn.futurix.gold.features.organization.entities.Branch;
import vn.futurix.gold.features.organization.entities.BranchGroup;
import vn.futurix.gold.features.organization.repositories.BranchGroupRepository;
import vn.futurix.gold.features.organization.repositories.BranchRepository;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import java.util.Locale;
import java.util.UUID;
import java.util.stream.Stream;

/**
 * Quản trị chi nhánh (organization.branches).
 * Quy tắc: mã duy nhất trong các chi nhánh chưa xóa và không sửa được sau khi đã lưu; luôn có đúng một chi nhánh chính,
 * chi nhánh chính phải đang hoạt động và không xóa được (đổi chi nhánh chính trước).
 */
@Service
@RequiredArgsConstructor
public class BranchService {

    private final BranchRepository branchRepository;
    private final BranchGroupRepository groupRepository;
    private final CurrentAccountService currentAccount;
    private final AccountNameService accountNames;

    @Transactional(readOnly = true)
    public List<BranchResponse> search(String keyword, Boolean active) {
        String pattern = keyword == null || keyword.isBlank() ? null : "%" + keyword.trim().toLowerCase(Locale.ROOT) + "%";
        return toResponses(branchRepository.search(pattern, active));
    }

    @Transactional(readOnly = true)
    public BranchResponse get(UUID id) {
        return toResponse(find(id));
    }

    /** Chi nhánh đầu tiên của hệ thống tự thành chi nhánh chính. */
    @Transactional
    public BranchResponse create(BranchRequest request) {
        String code = request.code().trim();
        if (branchRepository.existsByCodeAndDeletedAtIsNull(code)) {
            throw ApiException.conflict("Mã chi nhánh '" + code + "' đã tồn tại");
        }
        boolean first = !branchRepository.existsByDeletedAtIsNull();
        Long userId = currentAccount.currentAccountId();

        Branch branch = new Branch();
        branch.setCode(code);
        apply(branch, request);
        branch.setIsActive(first || request.active() == null || request.active());
        branch.setIsMain(first);
        branch.setCreatedBy(userId);
        branch.setUpdatedBy(userId);
        return toResponse(branchRepository.saveAndFlush(branch));
    }

    /** Mã chi nhánh giữ nguyên: gửi mã khác mã đã lưu bị từ chối. */
    @Transactional
    public BranchResponse update(UUID id, BranchRequest request) {
        Branch branch = find(id);
        if (!request.code().trim().equals(branch.getCode())) {
            throw ApiException.unprocessable("Mã chi nhánh đã lưu không được sửa");
        }
        if (request.active() != null) {
            if (!request.active() && Boolean.TRUE.equals(branch.getIsMain())) {
                throw ApiException.unprocessable("Không thể ngừng hoạt động chi nhánh chính. Hãy chọn chi nhánh chính khác trước");
            }
            branch.setIsActive(request.active());
        }
        apply(branch, request);
        branch.setUpdatedBy(currentAccount.currentAccountId());
        return toResponse(branchRepository.saveAndFlush(branch));
    }

    /** Đặt chi nhánh này làm chi nhánh chính; chi nhánh chính cũ thành chi nhánh thường. */
    @Transactional
    public BranchResponse setMain(UUID id) {
        Branch branch = find(id);
        if (Boolean.TRUE.equals(branch.getIsMain())) {
            return toResponse(branch);
        }
        if (!Boolean.TRUE.equals(branch.getIsActive())) {
            throw ApiException.unprocessable("Chi nhánh đang ngừng hoạt động không thể làm chi nhánh chính");
        }
        Long userId = currentAccount.currentAccountId();
        branchRepository.findByIsMainTrueAndDeletedAtIsNull().ifPresent(old -> {
            old.setIsMain(false);
            old.setUpdatedBy(userId);
            branchRepository.flush(); // bỏ cờ cũ trước, tránh vi phạm uq_branches_main (chỉ một chi nhánh chính)
        });
        branch.setIsMain(true);
        branch.setUpdatedBy(userId);
        return toResponse(branchRepository.saveAndFlush(branch));
    }

    /** Xóa mềm. Kho, hàng, khách… của chi nhánh vẫn giữ nguyên. */
    @Transactional
    public void delete(UUID id) {
        Branch branch = find(id);
        if (Boolean.TRUE.equals(branch.getIsMain())) {
            throw ApiException.unprocessable("Không thể xóa chi nhánh chính. Hãy chọn chi nhánh chính khác trước");
        }
        Long userId = currentAccount.currentAccountId();
        branch.setDeletedAt(OffsetDateTime.now());
        branch.setDeletedBy(userId);
        branch.setUpdatedBy(userId);
        branchRepository.saveAndFlush(branch);
    }

    private BranchResponse toResponse(Branch branch) {
        return toResponses(List.of(branch)).getFirst();
    }

    /** Kèm tên người tạo / người sửa, tra một lần cho cả danh sách. */
    private List<BranchResponse> toResponses(List<Branch> branches) {
        Map<Long, String> names = accountNames.namesOf(
                branches.stream().flatMap(b -> Stream.of(b.getCreatedBy(), b.getUpdatedBy())).toList());
        return branches.stream().map(b -> BranchResponse.of(b, names)).toList();
    }

    private Branch find(UUID id) {
        return branchRepository.findByUuidAndDeletedAtIsNull(id)
                .orElseThrow(() -> ApiException.notFound("Không tìm thấy chi nhánh"));
    }

    /** Các trường sửa được (trừ mã). */
    private void apply(Branch branch, BranchRequest request) {
        branch.setGroup(findGroup(request.groupId()));
        branch.setName(request.name().trim());
        branch.setPhone(blankToNull(request.phone()));
        branch.setEmail(blankToNull(request.email()));
        branch.setAddress(blankToNull(request.address()));
        branch.setTaxCode(blankToNull(request.taxCode()));
    }

    private BranchGroup findGroup(UUID groupId) {
        if (groupId == null) {
            return null;
        }
        return groupRepository.findByUuidAndDeletedAtIsNull(groupId)
                .orElseThrow(() -> ApiException.unprocessable("Nhóm chi nhánh không tồn tại hoặc đã bị xóa"));
    }

    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}
