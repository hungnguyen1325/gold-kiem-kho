package vn.futurix.gold.features.sales.services;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.futurix.gold.common.util.Texts;
import vn.futurix.gold.exceptions.ApiException;
import vn.futurix.gold.features.auth.services.AccountNameService;
import vn.futurix.gold.features.auth.services.CurrentAccountService;
import vn.futurix.gold.features.catalog.entities.Product;
import vn.futurix.gold.features.catalog.enums.ProductStatus;
import vn.futurix.gold.features.catalog.repositories.ProductRepository;
import vn.futurix.gold.features.finance.entities.PaymentMethod;
import vn.futurix.gold.features.finance.entities.PostingRule;
import vn.futurix.gold.features.finance.repositories.PaymentMethodRepository;
import vn.futurix.gold.features.finance.repositories.PostingRuleRepository;
import vn.futurix.gold.features.inventory.entities.Warehouse;
import vn.futurix.gold.features.inventory.repositories.WarehouseRepository;
import vn.futurix.gold.features.organization.entities.Branch;
import vn.futurix.gold.features.organization.repositories.BranchRepository;
import vn.futurix.gold.features.partner.entities.Customer;
import vn.futurix.gold.features.partner.repositories.CustomerRepository;
import vn.futurix.gold.features.sales.dtos.SalesInvoiceLineRequest;
import vn.futurix.gold.features.sales.dtos.SalesInvoiceRequest;
import vn.futurix.gold.features.sales.dtos.SalesInvoiceResponse;
import vn.futurix.gold.features.sales.dtos.SalesLineReportResponse;
import vn.futurix.gold.features.sales.entities.SalesInvoice;
import vn.futurix.gold.features.sales.entities.SalesInvoiceLine;
import vn.futurix.gold.features.sales.enums.InvoiceLineKind;
import vn.futurix.gold.features.sales.repositories.SalesInvoiceRepository;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.Stream;

/**
 * Hóa đơn mua bán tại quầy (sales.invoices). Không bán âm: mỗi dòng bán là một món có tem, được khóa ghi khi lưu
 * và phải đang trong kho (IN_STOCK) của đúng chi nhánh; lưu xong món chuyển sang đã bán (SOLD).
 * Sửa hóa đơn trả các món cũ về kho rồi bán lại theo các dòng mới; xóa hóa đơn trả mọi món về kho.
 * Dòng mua vào chỉ được ghi lại, chưa tạo hàng trong kho.
 * Thành tiền dòng = TL vàng (làm tròn 3 số lẻ) × đơn giá, làm tròn tới đồng; dòng bán cộng thêm tiền công và tiền đá.
 */
@Service
@RequiredArgsConstructor
public class SalesInvoiceService {

    private final SalesInvoiceRepository invoiceRepository;
    private final vn.futurix.gold.features.finance.repositories.CashVoucherRepository voucherRepository;
    private final vn.futurix.gold.common.util.DocNumbers docNumbers;
    private final ProductRepository productRepository;
    private final BranchRepository branchRepository;
    private final WarehouseRepository warehouseRepository;
    private final CustomerRepository customerRepository;
    private final PostingRuleRepository ruleRepository;
    private final PaymentMethodRepository methodRepository;
    private final CurrentAccountService currentAccount;
    private final vn.futurix.gold.features.auth.services.ResponsibleEmployeeService responsibleEmployee;
    private final AccountNameService accountNames;

    /** Tìm hóa đơn (không kèm dòng). Mọi tham số có thể null. */
    @Transactional(readOnly = true)
    public List<SalesInvoiceResponse> search(UUID branchId, LocalDate from, LocalDate to, UUID customerId, String product, String keyword, String status) {
        if (!Set.of("ALL", "PENDING", "SETTLED", "DELETED").contains(status)) throw ApiException.unprocessable("Trạng thái hóa đơn không hợp lệ");
        Long branch = branchId == null ? null : findBranch(branchId).getId();
        Long customer = customerId == null ? null : customerRepository.findByUuidAndDeletedAtIsNull(customerId)
                .orElseThrow(() -> ApiException.notFound("Không tìm thấy khách hàng")).getId();
        List<SalesInvoice> invoices = invoiceRepository.search(branch, from == null ? LocalDate.of(1900, 1, 1) : from,
                to == null ? LocalDate.of(9999, 12, 31) : to, customer, Texts.likePattern(keyword), Texts.likePattern(product), status);
        Map<Long, String> names = accountNames.namesOf(invoices.stream()
                .flatMap(i -> Stream.of(i.getCreatedBy(), i.getUpdatedBy())).filter(Objects::nonNull).toList());
        return invoices.stream().map(i -> SalesInvoiceResponse.of(i, names, false)).toList();
    }

    @Transactional(readOnly = true)
    public SalesInvoiceResponse get(UUID id) {
        return toResponse(invoiceRepository.findByUuid(id).orElseThrow(() -> ApiException.notFound("Không tìm thấy hóa đơn")));
    }

    /** Toàn bộ dòng hóa đơn trong kỳ cho báo cáo bán hàng (kèm tiền vốn từng món). */
    @Transactional(readOnly = true)
    public List<SalesLineReportResponse> reportLines(UUID branchId, LocalDate from, LocalDate to) {
        Long branch = branchId == null ? null : findBranch(branchId).getId();
        return invoiceRepository.reportLines(branch,
                        from == null ? LocalDate.of(1900, 1, 1) : from,
                        to == null ? LocalDate.of(9999, 12, 31) : to)
                .stream().map(SalesLineReportResponse::of).toList();
    }

    @Transactional
    public SalesInvoiceResponse create(SalesInvoiceRequest request) {
        Branch branch = findBranch(request.branchId());
        LocalDate date = request.invoiceDate() != null ? request.invoiceDate() : LocalDate.now();
        SalesInvoice invoice = new SalesInvoice();
        invoice.setBranch(branch);
        applyHeader(invoice, request, date);
        applyLines(invoice, request);
        invoice.setInvoiceNo(nextNumber(branch.getId(), date));
        invoice.createdBy(currentAccount.currentAccountId());
        return toResponse(invoiceRepository.saveAndFlush(invoice));
    }

    /** Sửa: chi nhánh và số hóa đơn giữ nguyên; các món của bản cũ trả về kho rồi bán lại theo dòng mới. */
    @Transactional
    public SalesInvoiceResponse update(UUID id, SalesInvoiceRequest request) {
        SalesInvoice invoice = find(id);
        if (!request.branchId().equals(invoice.getBranch().getUuid())) {
            throw ApiException.unprocessable("Không thể chuyển hóa đơn sang chi nhánh khác");
        }
        if (!"PENDING".equals(invoice.getStatus())) throw ApiException.conflict("Hóa đơn đã thu chi không được sửa. "
                + "Hãy xóa phiếu thu/chi của hóa đơn trong Sổ quỹ để hóa đơn trở về trạng thái treo rồi sửa.");
        invoice.getLines().clear();
        // Xóa dòng cũ trước khi thêm dòng mới (Hibernate thêm trước, xóa sau: trùng số dòng).
        invoiceRepository.flush();
        applyHeader(invoice, request, request.invoiceDate() != null ? request.invoiceDate() : invoice.getInvoiceDate());
        applyLines(invoice, request);
        invoice.setUpdatedBy(currentAccount.currentAccountId());
        return toResponse(invoiceRepository.saveAndFlush(invoice));
    }

    /**
     * Xóa mềm hóa đơn treo. Hóa đơn đã thu chi không xóa được: phải xóa phiếu thu/chi của nó trước
     * (hóa đơn trở về treo, xem {@link #unsettle}). Hóa đơn treo chưa trừ kho nên không phải hoàn kho.
     */
    @Transactional
    public void delete(UUID id) {
        SalesInvoice invoice = find(id);
        if (!"PENDING".equals(invoice.getStatus())) {
            throw ApiException.conflict("Hóa đơn " + invoice.getInvoiceNo() + " đã thu chi, không được xóa. "
                    + "Hãy xóa phiếu thu/chi của hóa đơn trong Sổ quỹ để hóa đơn trở về trạng thái treo.");
        }
        invoice.setStatus("DELETED");
        invoice.softDelete(currentAccount.currentAccountId());
        invoiceRepository.saveAndFlush(invoice);
    }

    /** Confirm payment and stock movement together, once, under invoice/product locks. */
    @Transactional
    public SalesInvoiceResponse settle(UUID id, vn.futurix.gold.features.sales.dtos.SettleInvoiceRequest request) {
        SalesInvoice invoice = find(id);
        if (!"PENDING".equals(invoice.getStatus())) throw ApiException.conflict("Hóa đơn đã được thu chi");
        PaymentMethod method = methodRepository.findByUuidAndDeletedAtIsNull(request.paymentMethodId())
                .orElseThrow(() -> ApiException.unprocessable("Tài khoản thu chi không tồn tại"));
        if (!Boolean.TRUE.equals(method.getIsActive())) throw ApiException.unprocessable("Tài khoản thu chi đã ngừng hoạt động");
        if (method.getKind() == vn.futurix.gold.features.finance.enums.PaymentKind.BANK &&
                (Texts.blankToNull(method.getBankName()) == null || Texts.blankToNull(method.getAccountNumber()) == null))
            throw ApiException.unprocessable("Vui lòng chọn tài khoản ngân hàng cụ thể, không dùng hình thức chuyển khoản chung");
        String employeeName = responsibleEmployee.requireName(request.employeeId());
        if (method.getKind() == vn.futurix.gold.features.finance.enums.PaymentKind.BANK &&
                (method.getPostingRule() == null || !Boolean.TRUE.equals(method.getPostingRule().getIsActive())))
            throw ApiException.unprocessable("Định khoản tự động của tài khoản ngân hàng chưa có hoặc đã ngừng hoạt động");
        List<Long> ids = invoice.getLines().stream().filter(l -> l.getKind() == InvoiceLineKind.SELL)
                .map(l -> l.getProduct().getId()).sorted().toList();
        Map<Long, Product> products = ids.isEmpty() ? Map.of() : productRepository.lockByIds(ids).stream()
                .collect(Collectors.toMap(Product::getId, Function.identity()));
        for (SalesInvoiceLine line : invoice.getLines()) {
            if (line.getKind() != InvoiceLineKind.SELL) continue;
            Product product = products.get(line.getProduct().getId());
            checkSellable(product, invoice.getBranch().getId(), line.getLineNo());
            if (invoice.getSellWarehouse() != null && (product.getWarehouse() == null ||
                    !product.getWarehouse().getId().equals(invoice.getSellWarehouse().getId())))
                throw ApiException.conflict("Món hàng không còn ở kho bán đã chọn");
            product.setStatus(ProductStatus.SOLD);
            product.setUpdatedBy(currentAccount.currentAccountId());
        }
        BigDecimal amount = invoice.getNetAmount().abs();
        boolean cash = method.getKind() == vn.futurix.gold.features.finance.enums.PaymentKind.CASH;
        invoice.setCashAmount(cash ? amount : BigDecimal.ZERO);
        invoice.setTransferAmount(cash ? BigDecimal.ZERO : amount);
        invoice.setTransferMethod(cash ? null : method);
        invoice.setSettlementMethod(method);
        invoice.setStatus("SETTLED");
        invoice.setSettledAt(java.time.OffsetDateTime.now(java.time.ZoneId.of("Asia/Bangkok")));
        invoice.setUpdatedBy(currentAccount.currentAccountId());
        // Equal-value exchanges still require confirmation, but have no cash movement.
        if (amount.signum() > 0) {
            var v = new vn.futurix.gold.features.finance.entities.CashVoucher();
            boolean receipt = invoice.getNetAmount().signum() > 0;
            v.setBranch(invoice.getBranch());
            v.setInvoiceId(invoice.getUuid());
            v.setKind(receipt ? vn.futurix.gold.features.finance.enums.VoucherKind.RECEIPT : vn.futurix.gold.features.finance.enums.VoucherKind.PAYMENT);
            v.setVoucherDate(invoice.getInvoiceDate());
            v.setTransactionTime(invoice.getTransactionTime());
            v.setPaymentMethod(method);
            v.setPostingRule(method.getPostingRule());
            v.setAmount(amount);
            v.setEmployeeId(request.employeeId());
            v.setEmployeeName(employeeName);
            v.setPartnerName(invoice.getCustomerName());
            v.setReason("Thu chi hóa đơn " + invoice.getInvoiceNo());
            v.setNote(invoice.getNote());
            v.setVoucherNo(docNumbers.next("finance.cash_vouchers", "voucher_no", receipt ? 18001 : 18002,
                    invoice.getBranch().getId(), receipt ? "PT" : "PC", v.getVoucherDate()));
            v.createdBy(currentAccount.currentAccountId());
            voucherRepository.saveAndFlush(v);
        }
        return toResponse(invoiceRepository.saveAndFlush(invoice));
    }

    /**
     * Phiếu thu/chi của hóa đơn bị xóa: hóa đơn trở về treo. Các món đã bán trả lại kho,
     * bỏ tài khoản thu chi đã chốt; hóa đơn lại sửa / xóa / thu chi được như mới lập.
     */
    @Transactional
    public void unsettle(UUID invoiceId) {
        SalesInvoice invoice = invoiceRepository.lockInvoice(invoiceId).orElse(null);
        if (invoice == null || !"SETTLED".equals(invoice.getStatus())) return;
        restoreStock(invoice);
        invoice.setStatus("PENDING");
        invoice.setSettledAt(null);
        invoice.setSettlementMethod(null);
        invoice.setTransferMethod(null);
        invoice.setTransferAmount(BigDecimal.ZERO);
        invoice.setCashAmount(BigDecimal.ZERO);
        invoice.setUpdatedBy(currentAccount.currentAccountId());
        invoiceRepository.saveAndFlush(invoice);
    }

    private void applyHeader(SalesInvoice invoice, SalesInvoiceRequest request, LocalDate date) {
        Long branchId = invoice.getBranch().getId();
        invoice.setInvoiceDate(date);
        invoice.setTransactionTime(vn.futurix.gold.common.util.TransactionTimes.resolve(date, request.transactionTime(), invoice.getTransactionTime(), invoice.getId() == null));
        Customer customer = null;
        if (request.customerId() != null) {
            customer = customerRepository.findByUuidAndDeletedAtIsNull(request.customerId())
                    .orElseThrow(() -> ApiException.unprocessable("Khách hàng không tồn tại hoặc đã bị xóa"));
            if (!customer.getBranch().getId().equals(branchId)) {
                throw ApiException.unprocessable("Khách hàng '" + customer.getFullName() + "' không thuộc chi nhánh của hóa đơn");
            }
        }
        invoice.setCustomer(customer);
        invoice.setCustomerName(customer != null ? customer.getFullName() : Texts.blankToNull(request.customerName()));
        invoice.setCustomerPhone(customer != null ? customer.getPhone() : Texts.blankToNull(request.customerPhone()));
        invoice.setEmployeeId(request.employeeId());
        invoice.setEmployeeName(responsibleEmployee.requireName(request.employeeId()));
        invoice.setStaffName(invoice.getEmployeeName());
        invoice.setSaleRule(null);
        invoice.setBuyRule(null);
        invoice.setSellWarehouse(findWarehouse(request.sellWarehouseId(), branchId, "Kho bán"));
        invoice.setBuyWarehouse(findWarehouse(request.buyWarehouseId(), branchId, "Kho mua"));
        invoice.setNote(Texts.blankToNull(request.note()));
        invoice.setTransferMethod(null);
    }

    /** Tạo các dòng, bán các món (khóa ghi, kiểm tra còn trong kho) và tính tiền của hóa đơn. */
    private void applyLines(SalesInvoice invoice, SalesInvoiceRequest request) {
        Long branchId = invoice.getBranch().getId();
        List<SalesInvoiceLineRequest> lines = request.lines();

        // Một món chỉ bán một lần trên một hóa đơn.
        Map<UUID, Integer> seen = new HashMap<>();
        for (int i = 0; i < lines.size(); i++) {
            SalesInvoiceLineRequest l = lines.get(i);
            if (l.kind() != InvoiceLineKind.SELL) continue;
            if (l.productId() == null) {
                throw ApiException.unprocessable("Dòng " + (i + 1) + ": chưa có món hàng để bán");
            }
            Integer first = seen.putIfAbsent(l.productId(), i + 1);
            if (first != null) {
                throw ApiException.conflict("Dòng " + (i + 1) + ": món hàng đã có ở dòng " + first);
            }
        }
        Map<UUID, Product> products = seen.isEmpty() ? Map.of()
                : productRepository.lockByUuids(seen.keySet()).stream().collect(Collectors.toMap(Product::getUuid, Function.identity()));

        Long userId = currentAccount.currentAccountId();
        BigDecimal sell = BigDecimal.ZERO;
        BigDecimal buy = BigDecimal.ZERO;
        int no = 0;
        for (SalesInvoiceLineRequest l : lines) {
            no++;
            SalesInvoiceLine line = new SalesInvoiceLine();
            line.setInvoice(invoice);
            line.setLineNo(no);
            line.setKind(l.kind());
            line.setPrice(orZero(l.price()));
            line.setNote(Texts.blankToNull(l.note()));
            if (l.kind() == InvoiceLineKind.SELL) {
                Product p = products.get(l.productId());
                checkSellable(p, branchId, no);

                line.setProduct(p);
                line.setCode(p.getCode());
                line.setSubCode(p.getSubCode());
                line.setName(p.getName());
                line.setGoldTypeCode(p.getGoldType().getCode());
                line.setQty(l.qty() == null ? 1 : l.qty());
                line.setTotalWeight(p.getTotalWeight());
                line.setStoneWeight(p.getStoneWeight());
                line.setLaborFee(orZero(l.laborFee()));
                line.setStoneFee(orZero(l.stoneFee()));
            } else {
                BigDecimal total = orZero(l.totalWeight());
                BigDecimal stone = orZero(l.stoneWeight());
                if (total.signum() <= 0) {
                    throw ApiException.unprocessable("Dòng " + no + ": hàng mua vào chưa có trọng lượng");
                }
                if (stone.compareTo(total) > 0) {
                    throw ApiException.unprocessable("Dòng " + no + ": trọng lượng đá lớn hơn tổng trọng lượng");
                }
                String code = Texts.blankToNull(l.code());
                String name = Texts.blankToNull(l.name());
                line.setCode(code != null ? code : "MUA");
                line.setSubCode(Texts.blankToNull(l.subCode()));
                line.setName(name != null ? name : "Hàng mua vào");
                line.setGoldTypeCode(Texts.blankToNull(l.goldTypeCode()));
                line.setQty(l.qty() == null ? 1 : l.qty());
                line.setTotalWeight(total);
                line.setStoneWeight(stone);
                line.setLaborFee(BigDecimal.ZERO);
                line.setStoneFee(BigDecimal.ZERO);
            }
            BigDecimal gold = line.getTotalWeight().subtract(line.getStoneWeight()).max(BigDecimal.ZERO).setScale(3, RoundingMode.HALF_UP);
            BigDecimal amount = gold.multiply(line.getPrice()).setScale(0, RoundingMode.HALF_UP);
            if (l.kind() == InvoiceLineKind.SELL) {
                amount = amount.add(line.getLaborFee()).add(line.getStoneFee());
                sell = sell.add(amount);
            } else {
                buy = buy.add(amount);
            }
            line.setAmount(amount);
            invoice.getLines().add(line);
        }

        BigDecimal discount = orZero(request.discountAmount());
        BigDecimal wastage = orZero(request.wastageAmount());
        if (discount.compareTo(sell) > 0) {
            throw ApiException.unprocessable("Chiết khấu vượt tiền hàng bán");
        }
        if (wastage.compareTo(buy) > 0) {
            throw ApiException.unprocessable("Trừ hao vượt tiền hàng mua vào");
        }
        BigDecimal net = sell.subtract(discount).subtract(buy.subtract(wastage));
        BigDecimal transfer = BigDecimal.ZERO;
        if (transfer.compareTo(net.abs()) > 0) {
            throw ApiException.unprocessable("Tiền chuyển khoản vượt số tiền phải " + (net.signum() < 0 ? "trả khách" : "thu"));
        }
        invoice.setSellAmount(sell);
        invoice.setBuyAmount(buy);
        invoice.setDiscountAmount(discount);
        invoice.setWastageAmount(wastage);
        invoice.setNetAmount(net);
        if (transfer.signum() > 0 && invoice.getTransferMethod() == null) {
            throw ApiException.unprocessable("Vui lòng chọn tài khoản nhận / trả chuyển khoản");
        }
        if (transfer.signum() == 0) {
            invoice.setTransferMethod(null);
        }
        invoice.setTransferAmount(transfer);
        invoice.setCashAmount(BigDecimal.ZERO);
    }

    /** Không bán âm: món phải còn, đúng chi nhánh, đang trong kho. */
    private static void checkSellable(Product p, Long branchId, int no) {
        if (p == null || p.getDeletedAt() != null) {
            throw ApiException.conflict("Dòng " + no + ": món hàng không tồn tại hoặc đã bị xóa");
        }
        if (!p.getBranch().getId().equals(branchId)) {
            throw ApiException.unprocessable("Dòng " + no + ": món '" + p.getCode() + "' thuộc chi nhánh khác");
        }
        if (p.getStatus() == ProductStatus.SOLD) {
            throw ApiException.conflict("Dòng " + no + ": món '" + p.getCode() + "' đã bán, không còn trong kho");
        }
        if (p.getStatus() != ProductStatus.IN_STOCK) {
            throw ApiException.conflict("Dòng " + no + ": món '" + p.getCode() + "' chưa nhập kho, không bán được");
        }
    }

    /** Trả các món đã bán trên hóa đơn về trong kho (khóa ghi trước). */
    private void restoreStock(SalesInvoice invoice) {
        List<Long> ids = invoice.getLines().stream().map(SalesInvoiceLine::getProduct).filter(Objects::nonNull).map(Product::getId).toList();
        if (ids.isEmpty()) return;
        Long userId = currentAccount.currentAccountId();
        for (Product p : productRepository.lockByIds(ids)) {
            if (p.getStatus() == ProductStatus.SOLD) {
                p.setStatus(ProductStatus.IN_STOCK);
                p.setUpdatedBy(userId);
            }
        }
    }

    /** HD<yyMM><4 số> (10 ký tự, vd. HD26120001), nối tiếp số lớn nhất của tháng trong chi nhánh (khóa theo chi nhánh để không trùng). */
    private String nextNumber(Long branchId, LocalDate date) {
        invoiceRepository.lockNumbering(branchId);
        String prefix = "HD" + date.format(DateTimeFormatter.ofPattern("yyMM"));
        String max = invoiceRepository.maxInvoiceNo(branchId, prefix);
        int seq = 1;
        if (max != null) {
            try {
                seq = Integer.parseInt(max.substring(prefix.length())) + 1;
            } catch (NumberFormatException ignored) {
                // Số lạ (sửa tay trong DB): đánh tiếp từ 1, chỉ mục duy nhất sẽ báo nếu trùng.
            }
        }
        return prefix + String.format("%04d", seq);
    }

    /** Định khoản được chọn, hoặc định khoản mặc định theo mã (không có trong danh mục thì để trống). */
    private PostingRule rule(UUID id, String defaultCode, String label) {
        if (id == null) return ruleRepository.findFirstByCodeIgnoreCaseAndDeletedAtIsNull(defaultCode).orElse(null);
        return ruleRepository.findByUuidAndDeletedAtIsNull(id)
                .orElseThrow(() -> ApiException.unprocessable(label + " không tồn tại hoặc đã bị xóa"));
    }

    private Warehouse findWarehouse(UUID id, Long branchId, String label) {
        if (id == null) return null;
        Warehouse w = warehouseRepository.findByUuidAndDeletedAtIsNull(id)
                .orElseThrow(() -> ApiException.unprocessable(label + " không tồn tại hoặc đã bị xóa"));
        if (!w.getBranch().getId().equals(branchId)) {
            throw ApiException.unprocessable(label + " '" + w.getName() + "' không thuộc chi nhánh của hóa đơn");
        }
        return w;
    }

    private SalesInvoiceResponse toResponse(SalesInvoice invoice) {
        Map<Long, String> names = accountNames.namesOf(Stream.of(invoice.getCreatedBy(), invoice.getUpdatedBy()).filter(Objects::nonNull).toList());
        return SalesInvoiceResponse.of(invoice, names, true);
    }

    private SalesInvoice find(UUID id) {
        return invoiceRepository.lockInvoice(id)
                .orElseThrow(() -> ApiException.notFound("Không tìm thấy hóa đơn"));
    }

    private Branch findBranch(UUID id) {
        return branchRepository.findByUuidAndDeletedAtIsNull(id)
                .orElseThrow(() -> ApiException.unprocessable("Chi nhánh không tồn tại hoặc đã bị xóa"));
    }

    private static BigDecimal orZero(BigDecimal v) {
        return v == null ? BigDecimal.ZERO : v;
    }
}
