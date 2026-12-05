package vn.futurix.gold.features.finance.services;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.futurix.gold.common.util.Texts;
import vn.futurix.gold.exceptions.ApiException;
import vn.futurix.gold.features.auth.services.CurrentAccountService;
import vn.futurix.gold.features.finance.dtos.*;
import vn.futurix.gold.features.finance.entities.LedgerAccount;
import vn.futurix.gold.features.finance.entities.PaymentMethod;
import vn.futurix.gold.features.finance.entities.PostingRule;
import vn.futurix.gold.features.finance.repositories.CashVoucherRepository;
import vn.futurix.gold.features.finance.repositories.LedgerAccountRepository;
import vn.futurix.gold.features.finance.repositories.PaymentMethodRepository;
import vn.futurix.gold.features.finance.repositories.PostingRuleRepository;
import vn.futurix.gold.features.sales.repositories.SalesInvoiceRepository;

import java.util.List;
import java.util.UUID;

/**
 * Danh mục kế toán dùng chung mọi chi nhánh: hệ thống tài khoản (cây), định khoản tự động (mã → tài khoản,
 * là hình thức bán / mua trên hóa đơn) và hình thức thanh toán (tiền mặt / tài khoản ngân hàng → định khoản).
 * Mã không đổi sau khi lưu; không xóa mục đang được dùng (hãy ngừng dùng).
 */
@Service
@RequiredArgsConstructor
public class AccountingService {

    private final LedgerAccountRepository accountRepository;
    private final PostingRuleRepository ruleRepository;
    private final PaymentMethodRepository methodRepository;
    private final CashVoucherRepository voucherRepository;
    private final SalesInvoiceRepository invoiceRepository;
    private final CurrentAccountService currentAccount;

    // ---------- tài khoản ----------

    @Transactional(readOnly = true)
    public List<AccountResponse> accounts() {
        return accountRepository.listAll().stream().map(AccountResponse::of).toList();
    }

    @Transactional
    public AccountResponse createAccount(AccountRequest r) {
        String code = r.code().trim();
        if (accountRepository.existsByCodeIgnoreCaseAndDeletedAtIsNull(code)) {
            throw ApiException.conflict("Số hiệu tài khoản '" + code + "' đã tồn tại");
        }
        LedgerAccount a = new LedgerAccount();
        a.setCode(code);
        a.setIsLedger(Boolean.TRUE.equals(r.ledger()));
        a.setIsDebt(Boolean.TRUE.equals(r.debt()));
        a.setIsActive(r.active() == null || r.active());
        applyAccount(a, r);
        a.createdBy(currentAccount.currentAccountId());
        return AccountResponse.of(accountRepository.saveAndFlush(a));
    }

    @Transactional
    public AccountResponse updateAccount(UUID id, AccountRequest r) {
        LedgerAccount a = findAccount(id);
        if (!r.code().trim().equalsIgnoreCase(a.getCode())) {
            throw ApiException.unprocessable("Số hiệu tài khoản đã lưu không được sửa");
        }
        if (r.ledger() != null) a.setIsLedger(r.ledger());
        if (r.debt() != null) a.setIsDebt(r.debt());
        if (r.active() != null) a.setIsActive(r.active());
        applyAccount(a, r);
        a.setUpdatedBy(currentAccount.currentAccountId());
        return AccountResponse.of(accountRepository.saveAndFlush(a));
    }

    private void applyAccount(LedgerAccount a, AccountRequest r) {
        a.setName(r.name().trim());
        a.setNote(Texts.blankToNull(r.note()));
        LedgerAccount parent = r.parentId() == null ? null : findAccount(r.parentId());
        // Không cho tài khoản làm con của chính nó hoặc của tài khoản con cháu nó.
        for (LedgerAccount p = parent; p != null; p = p.getParent()) {
            if (a.getId() != null && p.getId().equals(a.getId())) {
                throw ApiException.unprocessable("Tài khoản mẹ không được là chính nó hoặc tài khoản con của nó");
            }
        }
        a.setParent(parent);
    }

    @Transactional
    public void deleteAccount(UUID id) {
        LedgerAccount a = findAccount(id);
        if (accountRepository.existsByParent_IdAndDeletedAtIsNull(a.getId())) {
            throw ApiException.unprocessable("Tài khoản '" + a.getCode() + "' còn tài khoản con");
        }
        if (ruleRepository.existsByAccount_IdAndDeletedAtIsNull(a.getId())) {
            throw ApiException.unprocessable("Tài khoản '" + a.getCode() + "' đang được định khoản tự động dùng, hãy ngừng dùng thay vì xóa");
        }
        a.softDelete(currentAccount.currentAccountId());
        accountRepository.saveAndFlush(a);
    }

    public LedgerAccount findAccount(UUID id) {
        return accountRepository.findByUuidAndDeletedAtIsNull(id).orElseThrow(() -> ApiException.notFound("Không tìm thấy tài khoản kế toán"));
    }

    // ---------- định khoản tự động ----------

    @Transactional(readOnly = true)
    public List<PostingRuleResponse> rules() {
        return ruleRepository.listAll().stream().map(PostingRuleResponse::of).toList();
    }

    @Transactional
    public PostingRuleResponse createRule(PostingRuleRequest r) {
        String code = r.code().trim().toUpperCase();
        if (ruleRepository.existsByCodeIgnoreCaseAndDeletedAtIsNull(code)) {
            throw ApiException.conflict("Mã định khoản '" + code + "' đã tồn tại");
        }
        PostingRule rule = new PostingRule();
        rule.setCode(code);
        rule.setUseSell(Boolean.TRUE.equals(r.useSell()));
        rule.setUseBuy(Boolean.TRUE.equals(r.useBuy()));
        rule.setIsActive(r.active() == null || r.active());
        applyRule(rule, r);
        rule.createdBy(currentAccount.currentAccountId());
        return PostingRuleResponse.of(ruleRepository.saveAndFlush(rule));
    }

    @Transactional
    public PostingRuleResponse updateRule(UUID id, PostingRuleRequest r) {
        PostingRule rule = findRule(id);
        if (!r.code().trim().equalsIgnoreCase(rule.getCode())) {
            throw ApiException.unprocessable("Mã định khoản đã lưu không được sửa");
        }
        if (r.useSell() != null) rule.setUseSell(r.useSell());
        if (r.useBuy() != null) rule.setUseBuy(r.useBuy());
        if (r.active() != null) rule.setIsActive(r.active());
        applyRule(rule, r);
        rule.setUpdatedBy(currentAccount.currentAccountId());
        return PostingRuleResponse.of(ruleRepository.saveAndFlush(rule));
    }

    private void applyRule(PostingRule rule, PostingRuleRequest r) {
        rule.setName(r.name().trim());
        rule.setNote(Texts.blankToNull(r.note()));
        rule.setAccount(r.accountId() == null ? null : findAccount(r.accountId()));
    }

    @Transactional
    public void deleteRule(UUID id) {
        PostingRule rule = findRule(id);
        Long rid = rule.getId();
        if (methodRepository.existsByPostingRule_IdAndDeletedAtIsNull(rid) || voucherRepository.existsByPostingRule_IdAndDeletedAtIsNull(rid)
                || invoiceRepository.usesRule(rid)) {
            throw ApiException.unprocessable("Định khoản '" + rule.getCode() + "' đang được dùng, hãy ngừng dùng thay vì xóa");
        }
        rule.softDelete(currentAccount.currentAccountId());
        ruleRepository.saveAndFlush(rule);
    }

    public PostingRule findRule(UUID id) {
        return ruleRepository.findByUuidAndDeletedAtIsNull(id).orElseThrow(() -> ApiException.notFound("Không tìm thấy định khoản tự động"));
    }

    // ---------- hình thức thanh toán ----------

    @Transactional(readOnly = true)
    public List<PaymentMethodResponse> methods() {
        return methodRepository.listAll().stream().map(PaymentMethodResponse::of).toList();
    }

    @Transactional
    public PaymentMethodResponse createMethod(PaymentMethodRequest r) {
        String code = r.code().trim().toUpperCase();
        if (methodRepository.existsByCodeIgnoreCaseAndDeletedAtIsNull(code)) {
            throw ApiException.conflict("Mã hình thức '" + code + "' đã tồn tại");
        }
        PaymentMethod m = new PaymentMethod();
        m.setCode(code);
        m.setSortOrder(r.sortOrder() != null ? r.sortOrder() : methodRepository.maxSortOrder() + 1);
        m.setIsActive(r.active() == null || r.active());
        applyMethod(m, r);
        m.createdBy(currentAccount.currentAccountId());
        return PaymentMethodResponse.of(methodRepository.saveAndFlush(m));
    }

    @Transactional
    public PaymentMethodResponse updateMethod(UUID id, PaymentMethodRequest r) {
        PaymentMethod m = findMethod(id);
        if (!r.code().trim().equalsIgnoreCase(m.getCode())) {
            throw ApiException.unprocessable("Mã hình thức đã lưu không được sửa");
        }
        if (r.sortOrder() != null) m.setSortOrder(r.sortOrder());
        if (r.active() != null) m.setIsActive(r.active());
        applyMethod(m, r);
        m.setUpdatedBy(currentAccount.currentAccountId());
        return PaymentMethodResponse.of(methodRepository.saveAndFlush(m));
    }

    private void applyMethod(PaymentMethod m, PaymentMethodRequest r) {
        if (r.kind() == vn.futurix.gold.features.finance.enums.PaymentKind.BANK && r.postingRuleId() == null)
            throw ApiException.unprocessable("Tài khoản ngân hàng phải gắn định khoản tự động");
        m.setName(r.name().trim());
        m.setKind(r.kind());
        boolean bank = r.kind() == vn.futurix.gold.features.finance.enums.PaymentKind.BANK;
        m.setBankName(Texts.blankToNull(r.bankName()));
        m.setBankBin(bank ? Texts.blankToNull(r.bankBin()) : null);
        m.setAccountNumber(Texts.blankToNull(r.accountNumber()));
        m.setAccountHolder(Texts.blankToNull(r.accountHolder()));
        m.setNote(Texts.blankToNull(r.note()));
        m.setPostingRule(r.postingRuleId() == null ? null : findRule(r.postingRuleId()));
    }

    @Transactional
    public void deleteMethod(UUID id) {
        PaymentMethod m = findMethod(id);
        if (voucherRepository.existsByPaymentMethod_IdAndDeletedAtIsNull(m.getId()) || invoiceRepository.usesMethod(m.getId())) {
            throw ApiException.unprocessable("Hình thức '" + m.getName() + "' đã có chứng từ dùng, hãy ngừng dùng thay vì xóa");
        }
        m.softDelete(currentAccount.currentAccountId());
        methodRepository.saveAndFlush(m);
    }

    public PaymentMethod findMethod(UUID id) {
        return methodRepository.findByUuidAndDeletedAtIsNull(id).orElseThrow(() -> ApiException.notFound("Không tìm thấy hình thức thanh toán"));
    }
}
