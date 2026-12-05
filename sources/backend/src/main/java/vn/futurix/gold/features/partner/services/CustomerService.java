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
import vn.futurix.gold.features.partner.dtos.CustomerRequest;
import vn.futurix.gold.features.partner.dtos.CustomerResponse;
import vn.futurix.gold.features.partner.entities.Customer;
import vn.futurix.gold.features.partner.repositories.CustomerRepository;

import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Stream;

/**
 * Khách hàng (partner.customers). Khách thuộc một chi nhánh; chi nhánh và mã không đổi sau khi lưu;
 * mã duy nhất trong chi nhánh, bỏ trống thì lấy số điện thoại; nhóm khách dùng chung.
 */
@Service
@RequiredArgsConstructor
public class CustomerService {

    private final CustomerRepository customerRepository;
    private final CustomerGroupService groupService;
    private final BranchRepository branchRepository;
    private final CurrentAccountService currentAccount;
    private final AccountNameService accountNames;

    @Transactional(readOnly = true)
    public List<CustomerResponse> search(UUID branchId, String keyword) {
        Long branch = branchId == null ? null : findBranch(branchId).getId();
        return toResponses(customerRepository.search(branch, Texts.likePattern(keyword)));
    }

    @Transactional(readOnly = true)
    public CustomerResponse get(UUID id) {
        return toResponses(List.of(find(id))).getFirst();
    }

    @Transactional
    public CustomerResponse create(CustomerRequest request) {
        Branch branch = findBranch(request.branchId());
        String code = Texts.blankToNull(request.code());
        if (code == null) {
            code = Texts.blankToNull(request.phone());
            if (code == null) {
                throw ApiException.unprocessable("Vui lòng nhập mã khách hoặc số điện thoại");
            }
            code = code.replaceAll("[^0-9A-Za-z_.-]", "");
        }
        code = code.toUpperCase();
        if (customerRepository.existsByBranch_IdAndCodeAndDeletedAtIsNull(branch.getId(), code)) {
            throw ApiException.conflict("Mã khách '" + code + "' đã có trong chi nhánh này");
        }
        Customer customer = new Customer();
        customer.setBranch(branch);
        customer.setCode(code);
        apply(customer, request);
        customer.setIsActive(request.active() == null || request.active());
        customer.createdBy(currentAccount.currentAccountId());
        return toResponses(List.of(customerRepository.saveAndFlush(customer))).getFirst();
    }

    /** Chi nhánh và mã giữ nguyên: gửi giá trị khác giá trị đã lưu bị từ chối. */
    @Transactional
    public CustomerResponse update(UUID id, CustomerRequest request) {
        Customer customer = find(id);
        if (!request.branchId().equals(customer.getBranch().getUuid())) {
            throw ApiException.unprocessable("Không thể chuyển khách hàng sang chi nhánh khác");
        }
        if (request.code() == null || !request.code().trim().equalsIgnoreCase(customer.getCode())) {
            throw ApiException.unprocessable("Mã khách đã lưu không được sửa");
        }
        if (request.active() != null) {
            customer.setIsActive(request.active());
        }
        apply(customer, request);
        customer.setUpdatedBy(currentAccount.currentAccountId());
        return toResponses(List.of(customerRepository.saveAndFlush(customer))).getFirst();
    }

    /** Xóa mềm. */
    @Transactional
    public void delete(UUID id) {
        Customer customer = find(id);
        customer.softDelete(currentAccount.currentAccountId());
        customerRepository.saveAndFlush(customer);
    }

    private void apply(Customer c, CustomerRequest r) {
        c.setGroup(groupService.findOptional(r.groupId()));
        c.setFullName(r.fullName().trim());
        c.setPhone(Texts.blankToNull(r.phone()));
        c.setEmail(Texts.blankToNull(r.email()));
        c.setGender(r.gender());
        c.setBirthDate(r.birthDate());
        c.setAddress(Texts.blankToNull(r.address()));
        c.setIdCardNumber(Texts.blankToNull(r.idCardNumber()));
        c.setIdCardIssuedDate(r.idCardIssuedDate());
        c.setIdCardIssuedPlace(Texts.blankToNull(r.idCardIssuedPlace()));
        c.setTaxCode(Texts.blankToNull(r.taxCode()));
        c.setNote(Texts.blankToNull(r.note()));
    }

    private List<CustomerResponse> toResponses(List<Customer> customers) {
        Map<Long, String> names = accountNames.namesOf(
                customers.stream().flatMap(c -> Stream.of(c.getCreatedBy(), c.getUpdatedBy())).toList());
        return customers.stream().map(c -> CustomerResponse.of(c, names)).toList();
    }

    private Customer find(UUID id) {
        return customerRepository.findByUuidAndDeletedAtIsNull(id)
                .orElseThrow(() -> ApiException.notFound("Không tìm thấy khách hàng"));
    }

    private Branch findBranch(UUID id) {
        return branchRepository.findByUuidAndDeletedAtIsNull(id)
                .orElseThrow(() -> ApiException.unprocessable("Chi nhánh không tồn tại hoặc đã bị xóa"));
    }
}
