package vn.futurix.gold.features.inventory.services;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.futurix.gold.common.util.DocNumbers;
import vn.futurix.gold.common.util.Texts;
import vn.futurix.gold.exceptions.ApiException;
import vn.futurix.gold.features.auth.services.AccountNameService;
import vn.futurix.gold.features.auth.services.CurrentAccountService;
import vn.futurix.gold.features.catalog.dtos.ProductResponse;
import vn.futurix.gold.features.catalog.entities.Product;
import vn.futurix.gold.features.catalog.enums.ProductStatus;
import vn.futurix.gold.features.catalog.repositories.ProductRepository;
import vn.futurix.gold.features.inventory.dtos.StockDocRequest;
import vn.futurix.gold.features.inventory.dtos.StockDocResponse;
import vn.futurix.gold.features.inventory.entities.*;
import vn.futurix.gold.features.inventory.enums.IssueReason;
import vn.futurix.gold.features.inventory.enums.StocktakeResult;
import vn.futurix.gold.features.inventory.repositories.StockIssueRepository;
import vn.futurix.gold.features.inventory.repositories.StockTransferRepository;
import vn.futurix.gold.features.inventory.repositories.StocktakeRepository;
import vn.futurix.gold.features.inventory.repositories.WarehouseRepository;
import vn.futurix.gold.features.organization.entities.Branch;
import vn.futurix.gold.features.organization.repositories.BranchRepository;
import vn.futurix.gold.features.partner.entities.Supplier;
import vn.futurix.gold.features.partner.repositories.SupplierRepository;

import java.time.LocalDate;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.Stream;

/**
 * Xuất kho, chuyển kho, kiểm kho.
 *   Xuất: món phải đang trong kho của chi nhánh → ISSUED (rời kho); xóa phiếu trả món về kho cũ.
 *   Chuyển: món đang trong kho → đổi sang kho nhận (cùng chi nhánh); xóa phiếu đưa món về kho cũ nếu món vẫn ở kho nhận.
 *   Kiểm: so các món quét thấy với sổ sách lúc lưu → khớp / thiếu / thừa; không đổi gì trong kho.
 * Các món được khóa ghi khi lưu (hai phiếu cùng lúc không xử lý trùng một món).
 */
@Service
@RequiredArgsConstructor
public class StockDocService {

    private final StockIssueRepository issueRepository;
    private final StockTransferRepository transferRepository;
    private final StocktakeRepository stocktakeRepository;
    private final ProductRepository productRepository;
    private final WarehouseRepository warehouseRepository;
    private final SupplierRepository supplierRepository;
    private final BranchRepository branchRepository;
    private final DocNumbers docNumbers;
    private final CurrentAccountService currentAccount;
    private final vn.futurix.gold.features.auth.services.ResponsibleEmployeeService responsibleEmployee;
    private final AccountNameService accountNames;


    @Transactional
    public StockDocResponse updateIssue(UUID id, vn.futurix.gold.features.inventory.dtos.DocumentHeaderRequest r) {
        StockIssue d = issueRepository.findByUuidAndDeletedAtIsNull(id).orElseThrow(() -> ApiException.notFound("Không tìm thấy phiếu xuất"));
        d.setIssueDate(r.date());
        d.setTransactionTime(r.transactionTime() == null ? d.getTransactionTime() : r.transactionTime().withNano(0));
        d.setEmployeeName(responsibleEmployee.requireName(r.employeeId()));
        d.setEmployeeId(r.employeeId());
        d.setNote(Texts.blankToNull(r.note()));
        d.setUpdatedBy(currentAccount.currentAccountId());
        issueRepository.saveAndFlush(d);
        return getIssue(id);
    }

    @Transactional
    public StockDocResponse updateTransfer(UUID id, vn.futurix.gold.features.inventory.dtos.DocumentHeaderRequest r) {
        StockTransfer d = findTransfer(id);
        d.setTransferDate(r.date());
        d.setTransactionTime(r.transactionTime() == null ? d.getTransactionTime() : r.transactionTime().withNano(0));
        d.setEmployeeName(responsibleEmployee.requireName(r.employeeId()));
        d.setEmployeeId(r.employeeId());
        d.setNote(Texts.blankToNull(r.note()));
        d.setUpdatedBy(currentAccount.currentAccountId());
        transferRepository.saveAndFlush(d);
        return getTransfer(id);
    }

    @Transactional
    public StockDocResponse updateStocktake(UUID id, vn.futurix.gold.features.inventory.dtos.DocumentHeaderRequest r) {
        Stocktake d = findStocktake(id);
        d.setStocktakeDate(r.date());
        d.setTransactionTime(r.transactionTime() == null ? d.getTransactionTime() : r.transactionTime().withNano(0));
        d.setEmployeeName(responsibleEmployee.requireName(r.employeeId()));
        d.setEmployeeId(r.employeeId());
        d.setNote(Texts.blankToNull(r.note()));
        d.setUpdatedBy(currentAccount.currentAccountId());
        stocktakeRepository.saveAndFlush(d);
        return getStocktake(id);
    }

    // ---------- xuất kho ----------

    @Transactional(readOnly = true)
    public List<StockDocResponse> searchIssues(UUID branchId, LocalDate from, LocalDate to, String keyword) {
        List<StockIssue> list = issueRepository.search(branchOf(branchId), min(from), max(to), Texts.likePattern(keyword));
        Map<Long, String> names = names(list.stream().map(StockIssue::getCreatedBy));
        return list.stream().map(d -> issueResponse(d, names, false)).toList();
    }

    @Transactional(readOnly = true)
    public StockDocResponse getIssue(UUID id) {
        StockIssue d = issueRepository.findByUuidAndDeletedAtIsNull(id).orElseThrow(() -> ApiException.notFound("Không tìm thấy phiếu xuất"));
        return issueResponse(d, names(issueStream(d)), true);
    }

    @Transactional
    public StockDocResponse createIssue(StockDocRequest r) {
        Branch branch = findBranch(r.branchId());
        if (r.reason() == null) throw ApiException.unprocessable("Vui lòng chọn lý do xuất");
        Supplier supplier = null;
        if (r.supplierId() != null) {
            supplier = supplierRepository.findByUuidAndDeletedAtIsNull(r.supplierId())
                    .orElseThrow(() -> ApiException.unprocessable("Nhà cung cấp không tồn tại hoặc đã bị xóa"));
            if (!supplier.getBranch().getId().equals(branch.getId())) throw ApiException.unprocessable("Nhà cung cấp không thuộc chi nhánh của phiếu");
        }
        if (r.reason() == IssueReason.RETURN_SUPPLIER && supplier == null) throw ApiException.unprocessable("Trả nhà cung cấp: vui lòng chọn nhà cung cấp");
        List<Product> products = lockInStock(r.productIds(), branch);
        StockIssue d = new StockIssue();
        d.setEmployeeId(r.employeeId());
        d.setEmployeeName(responsibleEmployee.requireName(r.employeeId()));
        d.setBranch(branch);
        d.setTransactionTime(vn.futurix.gold.common.util.TransactionTimes.resolve(dateOf(r), r.transactionTime(), null, true));
        d.setIssueDate(dateOf(r));
        d.setReason(r.reason());
        d.setSupplier(supplier);
        d.setNote(Texts.blankToNull(r.note()));
        Long userId = currentAccount.currentAccountId();
        int no = 0;
        for (Product p : products) {
            IssueLine l = new IssueLine();
            l.setIssue(d);
            l.setLineNo(++no);
            l.setProduct(p);
            l.setWarehouse(p.getWarehouse());
            l.setCapitalCost(p.getCapitalCost());
            d.getLines().add(l);
            p.setStatus(ProductStatus.ISSUED);
            p.setUpdatedBy(userId);
        }
        d.setIssueNo(docNumbers.next("inventory.issues", "issue_no", 17001, branch.getId(), "XK", d.getIssueDate()));
        d.createdBy(userId);
        issueRepository.saveAndFlush(d);
        return issueResponse(d, names(issueStream(d)), true);
    }

    /** Xóa phiếu xuất: các món (còn đang ở trạng thái đã xuất) trở lại kho cũ. */
    @Transactional
    public void deleteIssue(UUID id) {
        StockIssue d = issueRepository.findByUuidAndDeletedAtIsNull(id).orElseThrow(() -> ApiException.notFound("Không tìm thấy phiếu xuất"));
        Long userId = currentAccount.currentAccountId();
        Map<Long, IssueLine> byProduct = d.getLines().stream().collect(Collectors.toMap(l -> l.getProduct().getId(), Function.identity()));
        if (!byProduct.isEmpty()) {
            for (Product p : productRepository.lockByIds(byProduct.keySet())) {
                if (p.getStatus() == ProductStatus.ISSUED) {
                    p.setStatus(ProductStatus.IN_STOCK);
                    p.setWarehouse(byProduct.get(p.getId()).getWarehouse());
                    p.setUpdatedBy(userId);
                }
            }
        }
        d.softDelete(userId);
        issueRepository.saveAndFlush(d);
    }

    // ---------- chuyển kho ----------

    @Transactional(readOnly = true)
    public List<StockDocResponse> searchTransfers(UUID branchId, LocalDate from, LocalDate to, String keyword) {
        List<StockTransfer> list = transferRepository.search(branchOf(branchId), min(from), max(to), Texts.likePattern(keyword));
        Map<Long, String> names = names(list.stream().map(StockTransfer::getCreatedBy));
        return list.stream().map(d -> transferResponse(d, names, false)).toList();
    }

    @Transactional(readOnly = true)
    public StockDocResponse getTransfer(UUID id) {
        StockTransfer d = findTransfer(id);
        return transferResponse(d, names(transferStream(d)), true);
    }

    @Transactional
    public StockDocResponse createTransfer(StockDocRequest r) {
        Branch branch = findBranch(r.branchId());
        if (r.warehouseId() == null) throw ApiException.unprocessable("Vui lòng chọn kho nhận");
        Warehouse to = findWarehouse(r.warehouseId(), branch, "Kho nhận");
        if (!Boolean.TRUE.equals(to.getIsActive())) throw ApiException.unprocessable("Kho '" + to.getName() + "' đang ngừng hoạt động");
        List<Product> products = lockInStock(r.productIds(), branch);
        StockTransfer d = new StockTransfer();
        d.setEmployeeId(r.employeeId());
        d.setEmployeeName(responsibleEmployee.requireName(r.employeeId()));
        d.setBranch(branch);
        d.setTransactionTime(vn.futurix.gold.common.util.TransactionTimes.resolve(dateOf(r), r.transactionTime(), null, true));
        d.setTransferDate(dateOf(r));
        d.setToWarehouse(to);
        d.setNote(Texts.blankToNull(r.note()));
        Long userId = currentAccount.currentAccountId();
        int no = 0;
        for (Product p : products) {
            if (p.getWarehouse() != null && p.getWarehouse().getId().equals(to.getId())) {
                throw ApiException.unprocessable("Món '" + p.getCode() + "' đã ở kho '" + to.getName() + "'");
            }
            TransferLine l = new TransferLine();
            l.setTransfer(d);
            l.setLineNo(++no);
            l.setProduct(p);
            l.setFromWarehouse(p.getWarehouse());
            d.getLines().add(l);
            p.setWarehouse(to);
            p.setUpdatedBy(userId);
        }
        d.setTransferNo(docNumbers.next("inventory.transfers", "transfer_no", 17002, branch.getId(), "CK", d.getTransferDate()));
        d.createdBy(userId);
        transferRepository.saveAndFlush(d);
        return transferResponse(d, names(transferStream(d)), true);
    }

    /** Xóa phiếu chuyển: chỉ khi mọi món vẫn đang ở kho nhận; món về lại kho cũ. */
    @Transactional
    public void deleteTransfer(UUID id) {
        StockTransfer d = findTransfer(id);
        Long userId = currentAccount.currentAccountId();
        Map<Long, TransferLine> byProduct = d.getLines().stream().collect(Collectors.toMap(l -> l.getProduct().getId(), Function.identity()));
        if (!byProduct.isEmpty()) {
            for (Product p : productRepository.lockByIds(byProduct.keySet())) {
                if (p.getStatus() != ProductStatus.IN_STOCK || p.getWarehouse() == null || !p.getWarehouse().getId().equals(d.getToWarehouse().getId())) {
                    throw ApiException.conflict("Món '" + p.getCode() + "' không còn ở kho nhận (đã bán / xuất / chuyển tiếp), không xóa được phiếu");
                }
                p.setWarehouse(byProduct.get(p.getId()).getFromWarehouse());
                p.setUpdatedBy(userId);
            }
        }
        d.softDelete(userId);
        transferRepository.saveAndFlush(d);
    }

    private StockTransfer findTransfer(UUID id) {
        return transferRepository.findByUuidAndDeletedAtIsNull(id).orElseThrow(() -> ApiException.notFound("Không tìm thấy phiếu chuyển kho"));
    }

    // ---------- kiểm kho ----------

    @Transactional(readOnly = true)
    public List<StockDocResponse> searchStocktakes(UUID branchId, LocalDate from, LocalDate to, String keyword) {
        List<Stocktake> list = stocktakeRepository.search(branchOf(branchId), min(from), max(to), Texts.likePattern(keyword));
        Map<Long, String> names = names(list.stream().map(Stocktake::getCreatedBy));
        return list.stream().map(d -> stocktakeResponse(d, names, false)).toList();
    }

    @Transactional(readOnly = true)
    public StockDocResponse getStocktake(UUID id) {
        Stocktake d = findStocktake(id);
        return stocktakeResponse(d, names(Stream.of(d.getCreatedBy())), true);
    }

    @Transactional
    public StockDocResponse createStocktake(StockDocRequest r) {
        if (r.warehouseId() == null || r.groupId() == null || r.employeeId() == null) throw ApiException.unprocessable("Vui lòng chọn kho, nhóm hàng và nhân viên kiểm");
        Branch branch = findBranch(r.branchId());
        Warehouse warehouse = r.warehouseId() == null ? null : findWarehouse(r.warehouseId(), branch, "Kho kiểm");
        Set<UUID> scannedIds = new LinkedHashSet<>(r.productIds());
        List<Product> scanned = scannedIds.isEmpty() ? List.of() : productRepository.findByUuidInAndDeletedAtIsNull(scannedIds);
        for (Product p : scanned) {
            if (!p.getBranch().getId().equals(branch.getId())) throw ApiException.unprocessable("Món '" + p.getCode() + "' thuộc chi nhánh khác");
        }
        if (scanned.size() != scannedIds.size()) throw ApiException.unprocessable("Có món quét không còn trong danh mục");
        List<Product> expected = productRepository.inStock(branch.getId(), warehouse == null ? null : warehouse.getId(), ProductStatus.IN_STOCK).stream().filter(p -> p.getGroup().getUuid().equals(r.groupId())).toList();
        Set<Long> scannedSet = scanned.stream().map(Product::getId).collect(Collectors.toSet());
        Set<Long> expectedSet = expected.stream().map(Product::getId).collect(Collectors.toSet());

        if (scanned.stream().anyMatch(p -> !expectedSet.contains(p.getId()))) throw ApiException.unprocessable("Mã hàng không thuộc tồn kho của nhóm đang kiểm");
        Stocktake d = new Stocktake();
        d.setEmployeeName(responsibleEmployee.requireName(r.employeeId()));
        d.setGroupId(r.groupId());
        d.setEmployeeId(r.employeeId());
        d.setBranch(branch);
        d.setTransactionTime(vn.futurix.gold.common.util.TransactionTimes.resolve(dateOf(r), r.transactionTime(), null, true));
        d.setStocktakeDate(dateOf(r));
        d.setWarehouse(warehouse);
        d.setNote(Texts.blankToNull(r.note()));
        int found = 0, missing = 0, extra = 0;
        for (Product p : expected) {
            boolean hit = scannedSet.contains(p.getId());
            addLine(d, p, hit ? StocktakeResult.FOUND : StocktakeResult.MISSING);
            if (hit) found++; else missing++;
        }
        for (Product p : scanned) {
            if (!expectedSet.contains(p.getId())) {
                addLine(d, p, StocktakeResult.EXTRA);
                extra++;
            }
        }
        d.setExpectedCount(expected.size());
        d.setFoundCount(found);
        d.setMissingCount(missing);
        d.setExtraCount(extra);
        d.setStocktakeNo(docNumbers.next("inventory.stocktakes", "stocktake_no", 17003, branch.getId(), "KK", d.getStocktakeDate()));
        d.createdBy(currentAccount.currentAccountId());
        stocktakeRepository.saveAndFlush(d);
        return stocktakeResponse(d, names(Stream.of(d.getCreatedBy())), true);
    }

    private static void addLine(Stocktake d, Product p, StocktakeResult result) {
        StocktakeLine l = new StocktakeLine();
        l.setStocktake(d);
        l.setProduct(p);
        l.setResult(result);
        l.setWarehouse(p.getWarehouse());
        d.getLines().add(l);
    }

    @Transactional
    public void deleteStocktake(UUID id) {
        Stocktake d = findStocktake(id);
        d.softDelete(currentAccount.currentAccountId());
        stocktakeRepository.saveAndFlush(d);
    }

    private Stocktake findStocktake(UUID id) {
        return stocktakeRepository.findByUuidAndDeletedAtIsNull(id).orElseThrow(() -> ApiException.notFound("Không tìm thấy phiếu kiểm kho"));
    }

    // ---------- chung ----------

    /** Khóa ghi các món theo thứ tự quét; mỗi món phải có, đúng chi nhánh, đang trong kho và không trùng. */
    private List<Product> lockInStock(List<UUID> ids, Branch branch) {
        if (ids.isEmpty()) throw ApiException.unprocessable("Phiếu chưa có món nào");
        if (ids.size() > 500) throw ApiException.unprocessable("Một phiếu tối đa 500 món");
        Set<UUID> seen = new HashSet<>();
        for (UUID id : ids) {
            if (!seen.add(id)) throw ApiException.conflict("Có món bị quét trùng trong phiếu");
        }
        Map<UUID, Product> locked = productRepository.lockByUuids(seen).stream().collect(Collectors.toMap(Product::getUuid, Function.identity()));
        List<Product> out = new ArrayList<>();
        int no = 0;
        for (UUID id : ids) {
            no++;
            Product p = locked.get(id);
            if (p == null || p.getDeletedAt() != null) throw ApiException.conflict("Dòng " + no + ": món hàng không tồn tại hoặc đã bị xóa");
            if (!p.getBranch().getId().equals(branch.getId())) throw ApiException.unprocessable("Dòng " + no + ": món '" + p.getCode() + "' thuộc chi nhánh khác");
            if (p.getStatus() != ProductStatus.IN_STOCK) {
                throw ApiException.conflict("Dòng " + no + ": món '" + p.getCode() + "' không còn trong kho ("
                        + switch (p.getStatus()) { case SOLD -> "đã bán"; case ISSUED -> "đã xuất"; default -> "chưa nhập kho"; } + ")");
            }
            out.add(p);
        }
        return out;
    }

    private Warehouse findWarehouse(UUID id, Branch branch, String label) {
        Warehouse w = warehouseRepository.findByUuidAndDeletedAtIsNull(id)
                .orElseThrow(() -> ApiException.unprocessable(label + " không tồn tại hoặc đã bị xóa"));
        if (!w.getBranch().getId().equals(branch.getId())) throw ApiException.unprocessable(label + " '" + w.getName() + "' không thuộc chi nhánh của phiếu");
        return w;
    }

    private Branch findBranch(UUID id) {
        return branchRepository.findByUuidAndDeletedAtIsNull(id).orElseThrow(() -> ApiException.unprocessable("Chi nhánh không tồn tại hoặc đã bị xóa"));
    }

    private Long branchOf(UUID id) {
        return id == null ? null : findBranch(id).getId();
    }

    private static LocalDate dateOf(StockDocRequest r) {
        return r.date() != null ? r.date() : LocalDate.now();
    }

    private static LocalDate min(LocalDate d) {
        return d == null ? LocalDate.of(1900, 1, 1) : d;
    }

    private static LocalDate max(LocalDate d) {
        return d == null ? LocalDate.of(9999, 12, 31) : d;
    }

    private Map<Long, String> names(Stream<Long> ids) {
        return accountNames.namesOf(ids.filter(Objects::nonNull).distinct().toList());
    }

    private static Stream<Long> issueStream(StockIssue d) {
        return Stream.concat(Stream.of(d.getCreatedBy()), d.getLines().stream().flatMap(l -> Stream.of(l.getProduct().getCreatedBy(), l.getProduct().getUpdatedBy())));
    }

    private static Stream<Long> transferStream(StockTransfer d) {
        return Stream.concat(Stream.of(d.getCreatedBy()), d.getLines().stream().flatMap(l -> Stream.of(l.getProduct().getCreatedBy(), l.getProduct().getUpdatedBy())));
    }

    private static UUID uuid(Warehouse w) {
        return w == null ? null : w.getUuid();
    }

    private static StockDocResponse issueResponse(StockIssue d, Map<Long, String> names, boolean withLines) {
        return new StockDocResponse(d.getUuid(), d.getIssueNo(), d.getBranch().getUuid(), d.getIssueDate(), d.getReason(),
                d.getSupplier() == null ? null : d.getSupplier().getUuid(), null, d.getNote(), d.getLines().size(), null, null, null, null,
                d.getCreatedAt(), names.get(d.getCreatedBy()),
                withLines ? d.getLines().stream().map(l -> new StockDocResponse.Line(l.getLineNo(), uuid(l.getWarehouse()), null, l.getCapitalCost(),
                        ProductResponse.of(l.getProduct(), names))).toList() : null, null, d.getEmployeeId(), d.getEmployeeName(), d.getTransactionTime());
    }

    private static StockDocResponse transferResponse(StockTransfer d, Map<Long, String> names, boolean withLines) {
        return new StockDocResponse(d.getUuid(), d.getTransferNo(), d.getBranch().getUuid(), d.getTransferDate(), null, null,
                d.getToWarehouse().getUuid(), d.getNote(), d.getLines().size(), null, null, null, null, d.getCreatedAt(), names.get(d.getCreatedBy()),
                withLines ? d.getLines().stream().map(l -> new StockDocResponse.Line(l.getLineNo(), uuid(l.getFromWarehouse()), null, null,
                        ProductResponse.of(l.getProduct(), names))).toList() : null, null, d.getEmployeeId(), d.getEmployeeName(), d.getTransactionTime());
    }

    private static StockDocResponse stocktakeResponse(Stocktake d, Map<Long, String> names, boolean withLines) {
        return new StockDocResponse(d.getUuid(), d.getStocktakeNo(), d.getBranch().getUuid(), d.getStocktakeDate(), null, null,
                uuid(d.getWarehouse()), d.getNote(), d.getExpectedCount() + d.getExtraCount(), d.getExpectedCount(), d.getFoundCount(),
                d.getMissingCount(), d.getExtraCount(), d.getCreatedAt(), names.get(d.getCreatedBy()),
                withLines ? d.getLines().stream().map(l -> new StockDocResponse.Line(null, uuid(l.getWarehouse()), l.getResult(), null,
                        ProductResponse.of(l.getProduct(), names))).toList() : null, d.getGroupId(), d.getEmployeeId(), d.getEmployeeName(), d.getTransactionTime());
    }
}
