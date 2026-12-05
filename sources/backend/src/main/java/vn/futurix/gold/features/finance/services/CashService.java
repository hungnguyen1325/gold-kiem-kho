package vn.futurix.gold.features.finance.services;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.futurix.gold.common.util.DocNumbers;
import vn.futurix.gold.common.util.Texts;
import vn.futurix.gold.exceptions.ApiException;
import vn.futurix.gold.features.auth.services.AccountNameService;
import vn.futurix.gold.features.auth.services.CurrentAccountService;
import vn.futurix.gold.features.finance.dtos.*;
import vn.futurix.gold.features.finance.entities.CashVoucher;
import vn.futurix.gold.features.finance.entities.ShiftClosing;
import vn.futurix.gold.features.finance.enums.PaymentKind;
import vn.futurix.gold.features.finance.enums.VoucherKind;
import vn.futurix.gold.features.finance.repositories.CashVoucherRepository;
import vn.futurix.gold.features.finance.repositories.ShiftClosingRepository;
import vn.futurix.gold.features.organization.entities.Branch;
import vn.futurix.gold.features.organization.repositories.BranchRepository;
import vn.futurix.gold.features.sales.entities.SalesInvoice;
import vn.futurix.gold.features.sales.repositories.SalesInvoiceRepository;
import vn.futurix.gold.features.sales.services.SalesInvoiceService;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.*;
import java.util.stream.Stream;

/**
 * Thu chi (finance.cash_vouchers) và chốt ca (finance.shift_closings).
 * Phiếu thu PT / phiếu chi PC đánh số theo chi nhánh và tháng. Chốt ca chụp lại số liệu tiền trong ngày
 * (hóa đơn mua bán + phiếu thu chi) rồi so tiền mặt theo sổ với tiền mặt đếm được.
 */
@Service
@RequiredArgsConstructor
public class CashService {

    private final CashVoucherRepository voucherRepository;
    private final ShiftClosingRepository closingRepository;
    private final SalesInvoiceRepository invoiceRepository;
    private final SalesInvoiceService invoiceService;
    private final BranchRepository branchRepository;
    private final AccountingService accounting;
    private final DocNumbers docNumbers;
    private final CurrentAccountService currentAccount;
    private final vn.futurix.gold.features.auth.services.ResponsibleEmployeeService responsibleEmployee;
    private final AccountNameService accountNames;

    // ---------- phiếu thu chi ----------

    @Transactional(readOnly = true)
    public List<CashVoucherResponse> search(UUID branchId, LocalDate from, LocalDate to, VoucherKind kind, String keyword) {
        Long branch = branchId == null ? null : findBranch(branchId).getId();
        List<CashVoucher> list = voucherRepository.search(branch, from == null ? LocalDate.of(1900, 1, 1) : from,
                to == null ? LocalDate.of(9999, 12, 31) : to, kind == null, kind == null ? VoucherKind.RECEIPT : kind, Texts.likePattern(keyword));
        Map<Long, String> names = accountNames.namesOf(list.stream().flatMap(v -> Stream.of(v.getCreatedBy(), v.getUpdatedBy())).filter(Objects::nonNull).toList());
        return list.stream().map(v -> CashVoucherResponse.of(v, names)).toList();
    }

    @Transactional
    public CashVoucherResponse create(CashVoucherRequest r) {
        Branch branch = findBranch(r.branchId());
        CashVoucher v = new CashVoucher();
        v.setBranch(branch);
        v.setKind(r.kind());
        apply(v, r);
        v.setVoucherNo(docNumbers.next("finance.cash_vouchers", "voucher_no", r.kind() == VoucherKind.RECEIPT ? 18001 : 18002,
                branch.getId(), r.kind() == VoucherKind.RECEIPT ? "PT" : "PC", v.getVoucherDate()));
        v.createdBy(currentAccount.currentAccountId());
        return toResponse(voucherRepository.saveAndFlush(v));
    }

    @Transactional
    public CashVoucherResponse update(UUID id, CashVoucherRequest r) {
        CashVoucher v = findVoucher(id);
        if (v.getInvoiceId() != null) {
            throw ApiException.conflict("Phiếu thu/chi của hóa đơn không được sửa. Xóa phiếu để hóa đơn gốc trở về trạng thái treo.");
        }
        if (!r.branchId().equals(v.getBranch().getUuid()) || r.kind() != v.getKind()) {
            throw ApiException.unprocessable("Không đổi được chi nhánh hoặc loại phiếu đã lưu");
        }
        apply(v, r);
        v.setUpdatedBy(currentAccount.currentAccountId());
        return toResponse(voucherRepository.saveAndFlush(v));
    }

    private void apply(CashVoucher v, CashVoucherRequest r) {
        v.setEmployeeId(r.employeeId());
        v.setEmployeeName(responsibleEmployee.requireName(r.employeeId()));
        v.setVoucherDate(r.voucherDate() != null ? r.voucherDate() : (v.getVoucherDate() != null ? v.getVoucherDate() : LocalDate.now()));
        var method = accounting.findMethod(r.paymentMethodId());
        if (!Boolean.TRUE.equals(method.getIsActive())) throw ApiException.unprocessable("Tài khoản thu chi đã ngừng hoạt động");
        if (method.getKind() == PaymentKind.BANK &&
                (Texts.blankToNull(method.getBankName()) == null || Texts.blankToNull(method.getAccountNumber()) == null))
            throw ApiException.unprocessable("Vui lòng chọn tài khoản ngân hàng cụ thể");
        v.setPaymentMethod(method);
        if (method.getKind() == PaymentKind.BANK && (method.getPostingRule() == null || !Boolean.TRUE.equals(method.getPostingRule().getIsActive())))
            throw ApiException.unprocessable("Định khoản tự động của tài khoản ngân hàng chưa có hoặc đã ngừng hoạt động");
        v.setPostingRule(method.getKind() == PaymentKind.BANK ? method.getPostingRule() : r.postingRuleId() == null ? null : accounting.findRule(r.postingRuleId()));
        v.setAmount(r.amount());
        v.setPartnerName(Texts.blankToNull(r.partnerName()));
        v.setReason(r.reason().trim());
        v.setNote(Texts.blankToNull(r.note()));
        v.setTransactionTime(vn.futurix.gold.common.util.TransactionTimes.resolve(v.getVoucherDate(), r.transactionTime(), v.getTransactionTime(), v.getId() == null));
    }

    @Transactional
    public void delete(UUID id) {
        CashVoucher v = findVoucher(id);
        v.softDelete(currentAccount.currentAccountId());
        voucherRepository.saveAndFlush(v);
        // Phiếu thu/chi của hóa đơn mua bán: xóa phiếu thì hóa đơn gốc trở về treo.
        if (v.getInvoiceId() != null) invoiceService.unsettle(v.getInvoiceId());
    }

    private CashVoucherResponse toResponse(CashVoucher v) {
        return CashVoucherResponse.of(v, accountNames.namesOf(Stream.of(v.getCreatedBy(), v.getUpdatedBy()).filter(Objects::nonNull).toList()));
    }

    private CashVoucher findVoucher(UUID id) {
        return voucherRepository.findByUuidAndDeletedAtIsNull(id).orElseThrow(() -> ApiException.notFound("Không tìm thấy phiếu thu chi"));
    }

    // ---------- chốt ca ----------

    @Transactional(readOnly = true)
    public ShiftSummary summary(UUID branchId, LocalDate date) {
        Branch branch = findBranch(branchId);
        return summarize(branch, date == null ? LocalDate.now() : date);
    }

    private ShiftSummary summarize(Branch branch, LocalDate date) {
        BigDecimal cashIn = BigDecimal.ZERO, cashOut = BigDecimal.ZERO, trIn = BigDecimal.ZERO, trOut = BigDecimal.ZERO;
        List<SalesInvoice> invoices = invoiceRepository.ofDay(branch.getId(), date);
        for (SalesInvoice i : invoices) {
            if (i.getNetAmount().signum() >= 0) {
                cashIn = cashIn.add(i.getCashAmount());
                trIn = trIn.add(i.getTransferAmount());
            } else {
                cashOut = cashOut.add(i.getCashAmount());
                trOut = trOut.add(i.getTransferAmount());
            }
        }
        BigDecimal vCashIn = BigDecimal.ZERO, vCashOut = BigDecimal.ZERO, vBankIn = BigDecimal.ZERO, vBankOut = BigDecimal.ZERO;
        List<CashVoucher> vouchers = voucherRepository.ofDay(branch.getId(), date);
        for (CashVoucher v : vouchers) {
            boolean cash = v.getPaymentMethod().getKind() == PaymentKind.CASH;
            boolean in = v.getKind() == VoucherKind.RECEIPT;
            if (cash && in) vCashIn = vCashIn.add(v.getAmount());
            else if (cash) vCashOut = vCashOut.add(v.getAmount());
            else if (in) vBankIn = vBankIn.add(v.getAmount());
            else vBankOut = vBankOut.add(v.getAmount());
        }
        return new ShiftSummary(branch.getUuid(), date, invoices.size(), cashIn, cashOut, trIn, trOut, vouchers.size(),
                vCashIn, vCashOut, vBankIn, vBankOut);
    }

    @Transactional(readOnly = true)
    public List<ShiftClosingResponse> closings(UUID branchId, LocalDate from, LocalDate to) {
        Long branch = branchId == null ? null : findBranch(branchId).getId();
        List<ShiftClosing> list = closingRepository.search(branch, from == null ? LocalDate.of(1900, 1, 1) : from, to == null ? LocalDate.of(9999, 12, 31) : to);
        Map<Long, String> names = accountNames.namesOf(list.stream().map(ShiftClosing::getCreatedBy).filter(Objects::nonNull).toList());
        return list.stream().map(s -> ShiftClosingResponse.of(s, names)).toList();
    }

    @Transactional
    public ShiftClosingResponse close(ShiftClosingRequest r) {
        Branch branch = findBranch(r.branchId());
        ShiftSummary sum = summarize(branch, r.closingDate());
        BigDecimal opening = r.openingCash() == null ? BigDecimal.ZERO : r.openingCash();
        BigDecimal expected = opening.add(sum.cashFlow());
        ShiftClosing s = new ShiftClosing();
        s.setEmployeeId(r.employeeId());
        s.setEmployeeName(responsibleEmployee.requireName(r.employeeId()));
        s.setBranch(branch);
        s.setClosingDate(r.closingDate());
        s.setOpeningCash(opening);
        s.setSalesCashIn(sum.salesCashIn());
        s.setSalesCashOut(sum.salesCashOut());
        s.setSalesTransferIn(sum.salesTransferIn());
        s.setSalesTransferOut(sum.salesTransferOut());
        s.setVoucherCashIn(sum.voucherCashIn());
        s.setVoucherCashOut(sum.voucherCashOut());
        s.setExpectedCash(expected);
        s.setCountedCash(r.countedCash());
        s.setDifference(r.countedCash().subtract(expected));
        s.setInvoiceCount(sum.invoiceCount());
        s.setVoucherCount(sum.voucherCount());
        s.setNote(Texts.blankToNull(r.note()));
        s.createdBy(currentAccount.currentAccountId());
        closingRepository.saveAndFlush(s);
        return ShiftClosingResponse.of(s, accountNames.namesOf(List.of(s.getCreatedBy())));
    }

    @Transactional
    public void deleteClosing(UUID id) {
        ShiftClosing s = closingRepository.findByUuidAndDeletedAtIsNull(id).orElseThrow(() -> ApiException.notFound("Không tìm thấy lần chốt ca"));
        s.softDelete(currentAccount.currentAccountId());
        closingRepository.saveAndFlush(s);
    }

    private Branch findBranch(UUID id) {
        return branchRepository.findByUuidAndDeletedAtIsNull(id).orElseThrow(() -> ApiException.unprocessable("Chi nhánh không tồn tại hoặc đã bị xóa"));
    }
}
