package vn.futurix.gold.features.inventory.services;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.futurix.gold.common.util.Texts;
import vn.futurix.gold.exceptions.ApiException;
import vn.futurix.gold.features.auth.services.AccountNameService;
import vn.futurix.gold.features.auth.services.CurrentAccountService;
import vn.futurix.gold.features.catalog.dtos.ProductRequest;
import vn.futurix.gold.features.catalog.entities.Product;
import vn.futurix.gold.features.catalog.enums.ProductStatus;
import vn.futurix.gold.features.catalog.services.ProductGroupService;
import vn.futurix.gold.features.catalog.services.ProductService;
import vn.futurix.gold.features.inventory.dtos.ReceiptLineRequest;
import vn.futurix.gold.features.inventory.dtos.ReceiptRequest;
import vn.futurix.gold.features.inventory.dtos.ReceiptReportLineResponse;
import vn.futurix.gold.features.inventory.dtos.ReceiptResponse;
import vn.futurix.gold.features.inventory.entities.Receipt;
import vn.futurix.gold.features.inventory.entities.ReceiptLine;
import vn.futurix.gold.features.inventory.entities.Warehouse;
import vn.futurix.gold.features.inventory.repositories.ReceiptRepository;
import vn.futurix.gold.features.inventory.repositories.WarehouseRepository;
import vn.futurix.gold.features.organization.entities.Branch;
import vn.futurix.gold.features.organization.repositories.BranchRepository;
import vn.futurix.gold.features.partner.entities.Supplier;
import vn.futurix.gold.features.partner.repositories.SupplierRepository;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Stream;
import java.util.UUID;

/**
 * Phiếu nhập hàng (inventory.receipts). Lập phiếu = tạo từng món hàng của phiếu (mã / mã vạch tự tạo khi bỏ trống)
 * và nhập thẳng vào kho của phiếu; nhà cung cấp của phiếu ghi vào mọi món. Tiền vốn mỗi món = giá mua + công gốc + đá gốc;
 * tổng tiền vốn là số phải trả nhà cung cấp, đã trả không được vượt tổng.
 */
@Service
@RequiredArgsConstructor
public class ReceiptService {

    private final ReceiptRepository receiptRepository;
    private final vn.futurix.gold.features.catalog.repositories.ProductRepository productRepository;
    private final jakarta.persistence.EntityManager entityManager;
    private final WarehouseRepository warehouseRepository;
    private final BranchRepository branchRepository;
    private final SupplierRepository supplierRepository;
    private final ProductService productService;
    private final ProductGroupService groupService;
    private final CurrentAccountService currentAccount;
    private final vn.futurix.gold.features.auth.services.ResponsibleEmployeeService responsibleEmployee;
    private final AccountNameService accountNames;

    /** Tìm phiếu (không kèm dòng). Mọi tham số có thể null; không có ngày thì không giới hạn ngày. */
    @Transactional(readOnly = true)
    public List<ReceiptResponse> search(UUID branchId, LocalDate from, LocalDate to, UUID warehouseId, UUID supplierId,
                                        UUID groupId, String product, String keyword) {
        Long branch = branchId == null ? null : findBranch(branchId).getId();
        Long warehouse = warehouseId == null ? null : warehouseRepository.findByUuidAndDeletedAtIsNull(warehouseId)
                .orElseThrow(() -> ApiException.notFound("Không tìm thấy kho")).getId();
        Long supplier = supplierId == null ? null : supplierRepository.findByUuidAndDeletedAtIsNull(supplierId)
                .orElseThrow(() -> ApiException.notFound("Không tìm thấy nhà cung cấp")).getId();
        Set<Long> groups = groupId == null ? Set.of(-1L) : groupService.subtreeIds(groupId);
        List<Receipt> receipts = receiptRepository.search(branch, from == null ? LocalDate.of(1900, 1, 1) : from,
                to == null ? LocalDate.of(9999, 12, 31) : to, warehouse, supplier, Texts.likePattern(keyword),
                groupId == null, groups, Texts.likePattern(product));
        Map<Long, String> names = accountNames.namesOf(receipts.stream().map(Receipt::getCreatedBy).toList());
        return receipts.stream().map(r -> ReceiptResponse.of(r, names, false)).toList();
    }

    /** Toàn bộ dòng phiếu nhập trong kỳ cho báo cáo nhập kho. */
    @Transactional(readOnly = true)
    public List<ReceiptReportLineResponse> reportLines(UUID branchId, LocalDate from, LocalDate to) {
        Long branch = branchId == null ? null : findBranch(branchId).getId();
        return receiptRepository.reportLines(branch,
                        from == null ? LocalDate.of(1900, 1, 1) : from,
                        to == null ? LocalDate.of(9999, 12, 31) : to)
                .stream().map(ReceiptReportLineResponse::of).toList();
    }

    @Transactional(readOnly = true)
    public ReceiptResponse get(UUID id) {
        return toResponse(find(id));
    }

    @Transactional
    public ReceiptResponse create(ReceiptRequest request) {
        Branch branch = findBranch(request.branchId());
        Warehouse warehouse = warehouseRepository.findByUuidAndDeletedAtIsNull(request.warehouseId())
                .orElseThrow(() -> ApiException.unprocessable("Kho nhập không tồn tại hoặc đã bị xóa"));
        if (!warehouse.getBranch().getId().equals(branch.getId())) {
            throw ApiException.unprocessable("Kho '" + warehouse.getName() + "' không thuộc chi nhánh của phiếu");
        }
        if (!Boolean.TRUE.equals(warehouse.getIsActive())) {
            throw ApiException.unprocessable("Kho '" + warehouse.getName() + "' đang ngừng hoạt động");
        }
        Supplier supplier = null;
        if (request.supplierId() != null) {
            supplier = supplierRepository.findByUuidAndDeletedAtIsNull(request.supplierId())
                    .orElseThrow(() -> ApiException.unprocessable("Nhà cung cấp không tồn tại hoặc đã bị xóa"));
            if (!supplier.getBranch().getId().equals(branch.getId())) {
                throw ApiException.unprocessable("Nhà cung cấp '" + supplier.getName() + "' không thuộc chi nhánh của phiếu");
            }
        }
        LocalDate date = request.receiptDate() != null ? request.receiptDate() : LocalDate.now();
        Long userId = currentAccount.currentAccountId();

        Receipt receipt = new Receipt();
        receipt.setEmployeeId(request.employeeId());
        receipt.setEmployeeName(responsibleEmployee.requireName(request.employeeId()));
        receipt.setBranch(branch);
        receipt.setWarehouse(warehouse);
        receipt.setSupplier(supplier);
        receipt.setReceiptDate(date);
        receipt.setTransactionTime(vn.futurix.gold.common.util.TransactionTimes.resolve(date, request.transactionTime(), null, true));
        receipt.setNote(Texts.blankToNull(request.note()));

        BigDecimal total = BigDecimal.ZERO;
        int no = 0;
        for (ReceiptLineRequest line : request.lines()) {
            no++;
            // Tiền vốn = giá mua (đ/chỉ) × trọng lượng vàng + công gốc + đá gốc; không làm tròn (BigDecimal nhân giữ đủ số lẻ).
            BigDecimal goldWeight = line.totalWeight().subtract(orZero(line.stoneWeight()));
            BigDecimal capital = orZero(line.purchasePrice()).multiply(goldWeight).add(orZero(line.costLaborFee())).add(orZero(line.costStoneFee()));
            Product product;
            try {
                product = productService.createEntity(new ProductRequest(branch.getUuid(), line.groupId(), line.goldTypeId(), line.unitId(),
                        request.supplierId(), line.code(), line.subCode(), line.barcode(), line.name(), line.vatName(),
                        line.totalWeight(), line.stoneWeight(), line.laborFee(), line.stoneFee(), line.sellPrice(),
                        line.purchasePrice(), line.costLaborFee(), line.costStoneFee(), capital, line.note()));
            } catch (ApiException e) {
                throw new ApiException(e.getStatus(), "Dòng " + no + ": " + e.getMessage());
            }
            product.setStatus(ProductStatus.IN_STOCK);
            product.setWarehouse(warehouse);
            ReceiptLine rl = new ReceiptLine();
            rl.setReceipt(receipt);
            rl.setProduct(product);
            rl.setLineNo(no);
            rl.setCapitalCost(capital);
            receipt.getLines().add(rl);
            total = total.add(capital);
        }

        BigDecimal cash = orZero(request.cashPaidCost());
        BigDecimal transfer = orZero(request.transferPaidCost());
        if (cash.add(transfer).compareTo(total) > 0) {
            throw ApiException.unprocessable("Số tiền đã trả vượt tổng tiền phiếu");
        }
        receipt.setTotalCost(total);
        receipt.setCashPaidCost(cash);
        receipt.setTransferPaidCost(transfer);
        receipt.setReceiptNo(nextNumber(branch.getId(), date));
        receipt.createdBy(userId);
        return toResponse(receiptRepository.saveAndFlush(receipt));
    }

    /** PN<yyMM>-<4 số>, nối tiếp số lớn nhất của tháng trong chi nhánh (khóa theo chi nhánh để không trùng). */
    private String nextNumber(Long branchId, LocalDate date) {
        receiptRepository.lockNumbering(branchId);
        String prefix = "PN" + date.format(DateTimeFormatter.ofPattern("yyMM")) + "-";
        String max = receiptRepository.maxReceiptNo(branchId, prefix);
        int seq = 1;
        if (max != null) {
            try {
                seq = Integer.parseInt(max.substring(prefix.length())) + 1;
            } catch (NumberFormatException ignored) {
                // Số phiếu lạ (nhập tay trong DB): đánh tiếp từ 1, chỉ mục duy nhất sẽ báo nếu trùng.
            }
        }
        return prefix + String.format("%04d", seq);
    }

    private ReceiptResponse toResponse(Receipt receipt) {
        Map<Long, String> names = accountNames.namesOf(Stream.concat(Stream.of(receipt.getCreatedBy()),
                receipt.getLines().stream().flatMap(l -> Stream.of(l.getProduct().getCreatedBy(), l.getProduct().getUpdatedBy()))).toList());
        return ReceiptResponse.of(receipt, names, true);
    }


    @Transactional
    public ReceiptResponse updateHeader(UUID id, vn.futurix.gold.features.inventory.dtos.DocumentHeaderRequest r) {
        Receipt d = find(id);
        d.setReceiptDate(r.date());
        d.setTransactionTime(r.transactionTime() == null ? d.getTransactionTime() : r.transactionTime().withNano(0));
        d.setEmployeeName(responsibleEmployee.requireName(r.employeeId()));
        d.setEmployeeId(r.employeeId());
        d.setNote(Texts.blankToNull(r.note()));
        d.setUpdatedBy(currentAccount.currentAccountId());
        return toResponse(receiptRepository.saveAndFlush(d));
    }

    @Transactional
    public void delete(UUID id) {
        Receipt d = find(id);
        var ids = d.getLines().stream().map(l -> l.getProduct().getId()).toList();
        var products = productRepository.lockByIds(ids);
        for (var p : products) {
            if (p.getStatus() != ProductStatus.IN_STOCK || p.getWarehouse() == null || !p.getWarehouse().getId().equals(d.getWarehouse().getId()))
                throw ApiException.unprocessable("Không thể xóa: hàng đã bán, xuất hoặc chuyển kho");
            for (String table : java.util.List.of("sales.invoice_lines", "inventory.issue_lines", "inventory.transfer_lines", "inventory.stocktake_lines")) {
                Number count = (Number) entityManager.createNativeQuery("select count(*) from " + table + " where product_id = :id", Long.class).setParameter("id", p.getId()).getSingleResult();
                if (count.longValue() > 0) throw ApiException.unprocessable("Không thể xóa phiếu nhập: hàng đã có chứng từ liên quan");
            }
        }
        Long user = currentAccount.currentAccountId();
        for (var p : products) {
            p.setStatus(ProductStatus.DRAFT);
            p.setWarehouse(null);
            p.setUpdatedBy(user);
        }
        d.softDelete(user);
        receiptRepository.saveAndFlush(d);
    }

    private Receipt find(UUID id) {
        return receiptRepository.findByUuidAndDeletedAtIsNull(id)
                .orElseThrow(() -> ApiException.notFound("Không tìm thấy phiếu nhập"));
    }

    private Branch findBranch(UUID id) {
        return branchRepository.findByUuidAndDeletedAtIsNull(id)
                .orElseThrow(() -> ApiException.unprocessable("Chi nhánh không tồn tại hoặc đã bị xóa"));
    }

    private static BigDecimal orZero(BigDecimal v) {
        return v == null ? BigDecimal.ZERO : v;
    }
}
