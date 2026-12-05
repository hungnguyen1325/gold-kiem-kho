package vn.futurix.gold.features.catalog.services;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.futurix.gold.common.util.Texts;
import vn.futurix.gold.exceptions.ApiException;
import vn.futurix.gold.features.auth.services.AccountNameService;
import vn.futurix.gold.features.auth.services.CurrentAccountService;
import vn.futurix.gold.features.catalog.dtos.ProductCodeRequest;
import vn.futurix.gold.features.catalog.dtos.ProductCodeResponse;
import vn.futurix.gold.features.catalog.dtos.ProductIdsRequest;
import vn.futurix.gold.features.catalog.dtos.ProductReceiveRequest;
import vn.futurix.gold.features.catalog.dtos.ProductRequest;
import vn.futurix.gold.features.catalog.dtos.ProductResponse;
import vn.futurix.gold.features.catalog.entities.GoldType;
import vn.futurix.gold.features.catalog.entities.Product;
import vn.futurix.gold.features.catalog.enums.ProductStatus;
import vn.futurix.gold.features.catalog.repositories.ProductRepository;
import vn.futurix.gold.features.inventory.entities.Warehouse;
import vn.futurix.gold.features.inventory.repositories.WarehouseRepository;
import vn.futurix.gold.features.organization.entities.Branch;
import vn.futurix.gold.features.organization.repositories.BranchRepository;
import vn.futurix.gold.features.partner.entities.Supplier;
import vn.futurix.gold.features.partner.repositories.SupplierRepository;

import java.math.BigDecimal;
import java.security.SecureRandom;
import java.text.Normalizer;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Stream;

/**
 * Hàng hóa (catalog.products): mỗi dòng một món hàng có tem, thuộc riêng một chi nhánh.
 * Quy tắc: chi nhánh và mã không đổi sau khi lưu; mã và mã vạch duy nhất trong chi nhánh;
 * nhà cung cấp và kho phải cùng chi nhánh với hàng; hàng mới ở trạng thái chưa nhập kho (DRAFT),
 * nhập kho chuyển sang IN_STOCK; chỉ xóa được hàng chưa nhập kho.
 */
@Service
@RequiredArgsConstructor
public class ProductService {

    private final ProductRepository productRepository;
    private final ProductGroupService groupService;
    private final GoldTypeService goldTypeService;
    private final UnitService unitService;
    private final BranchRepository branchRepository;
    private final WarehouseRepository warehouseRepository;
    private final SupplierRepository supplierRepository;
    private final CurrentAccountService currentAccount;
    private final AccountNameService accountNames;

    /** Lọc theo chi nhánh, nhóm (gồm nhóm con), trạng thái, từ khóa (mã / mã vạch / tên); null = không lọc. */
    @Transactional(readOnly = true)
    public List<ProductResponse> search(UUID branchId, UUID groupId, ProductStatus status, String keyword) {
        Long branch = branchId == null ? null : findBranch(branchId).getId();
        Set<Long> groups = groupId == null ? Set.of(-1L) : groupService.subtreeIds(groupId);
        return toResponses(productRepository.search(branch, groupId == null, groups,
                status == null, status == null ? ProductStatus.DRAFT : status, Texts.likePattern(keyword)));
    }

    @Transactional(readOnly = true)
    public ProductResponse get(UUID id) {
        return toResponses(List.of(find(id))).getFirst();
    }

    /** Tra món theo đúng mã hàng / mã vạch trong chi nhánh (mọi trạng thái; bán được hay không do client / hóa đơn kiểm tra). */
    @Transactional(readOnly = true)
    public ProductResponse lookup(UUID branchId, String code) {
        String key = code == null ? "" : code.trim().toLowerCase();
        if (key.isEmpty()) {
            throw ApiException.unprocessable("Vui lòng nhập mã hàng hoặc mã vạch");
        }
        List<Product> found = productRepository.lookup(findBranch(branchId).getId(), key);
        if (found.isEmpty()) {
            throw ApiException.notFound("Không có hàng mã '" + code.trim() + "' trong chi nhánh");
        }
        return toResponses(List.of(found.getFirst())).getFirst();
    }

    @Transactional
    public ProductResponse create(ProductRequest request) {
        return toResponses(List.of(createEntity(request))).getFirst();
    }

    /**
     * Cấp trước `count` cặp mã hàng + mã vạch không trùng với hàng trong chi nhánh, với nhau và với các mã loại trừ.
     * Chưa giữ chỗ: khi lưu, mã vẫn được kiểm tra trùng lần nữa.
     */
    @Transactional(readOnly = true)
    public List<ProductCodeResponse> allocateCodes(ProductCodeRequest request) {
        Long branchId = findBranch(request.branchId()).getId();
        String groupName = groupService.find(request.groupId()).getName();
        Set<String> codes = new HashSet<>();
        Set<String> barcodes = new HashSet<>();
        if (request.excludeCodes() != null) request.excludeCodes().stream().filter(c -> c != null && !c.isBlank()).forEach(c -> codes.add(c.trim().toUpperCase()));
        if (request.excludeBarcodes() != null) request.excludeBarcodes().stream().filter(c -> c != null && !c.isBlank()).forEach(c -> barcodes.add(c.trim()));
        List<ProductCodeResponse> result = new ArrayList<>(request.count());
        for (int i = 0; i < request.count(); i++) {
            String code = generateCode(branchId, groupName, codes);
            String barcode = generateBarcode(branchId, barcodes);
            codes.add(code);
            barcodes.add(barcode);
            result.add(new ProductCodeResponse(code, barcode));
        }
        return result;
    }

    /** Tạo một món hàng chưa nhập kho (dùng cho thêm hàng và cho phiếu nhập). */
    @Transactional
    public Product createEntity(ProductRequest request) {
        Branch branch = findBranch(request.branchId());
        String code = Texts.blankToNull(request.code());
        code = code == null ? generateCode(branch.getId(), groupService.find(request.groupId()).getName(), Set.of()) : code.toUpperCase();
        if (productRepository.existsByBranch_IdAndCodeAndDeletedAtIsNull(branch.getId(), code)) {
            throw ApiException.conflict("Mã hàng '" + code + "' đã có trong chi nhánh này");
        }
        Product product = new Product();
        product.setBranch(branch);
        product.setCode(code);
        product.setStatus(ProductStatus.DRAFT);
        GoldType goldType = goldTypeService.find(request.goldTypeId());
        if (!Boolean.TRUE.equals(goldType.getIsActive())) {
            throw ApiException.unprocessable("Tuổi vàng '" + goldType.getCode() + "' đã ngừng dùng");
        }
        apply(product, request, goldType);
        product.createdBy(currentAccount.currentAccountId());
        return productRepository.saveAndFlush(product);
    }

    /** Chi nhánh và mã giữ nguyên: gửi giá trị khác giá trị đã lưu bị từ chối. */
    @Transactional
    public ProductResponse update(UUID id, ProductRequest request) {
        Product product = find(id);
        if (!request.branchId().equals(product.getBranch().getUuid())) {
            throw ApiException.unprocessable("Không thể chuyển hàng sang chi nhánh khác");
        }
        if (request.code() == null || !request.code().trim().equalsIgnoreCase(product.getCode())) {
            throw ApiException.unprocessable("Mã hàng đã lưu không được sửa");
        }
        apply(product, request, goldTypeService.find(request.goldTypeId()));
        product.setUpdatedBy(currentAccount.currentAccountId());
        return toResponses(List.of(productRepository.saveAndFlush(product))).getFirst();
    }

    /** Xóa mềm; chỉ hàng chưa nhập kho. */
    @Transactional
    public void delete(UUID id) {
        Product product = find(id);
        if (product.getStatus() != ProductStatus.DRAFT) {
            throw ApiException.unprocessable("Chỉ xóa được hàng chưa nhập kho ('" + product.getCode() + "' đã nhập kho hoặc đã bán)");
        }
        product.softDelete(currentAccount.currentAccountId());
        productRepository.saveAndFlush(product);
    }

    /** Nhập kho: hàng chưa nhập kho vào một kho đang hoạt động cùng chi nhánh. */
    @Transactional
    public List<ProductResponse> receive(ProductReceiveRequest request) {
        Warehouse warehouse = warehouseRepository.findByUuidAndDeletedAtIsNull(request.warehouseId())
                .orElseThrow(() -> ApiException.unprocessable("Kho không tồn tại hoặc đã bị xóa"));
        if (!Boolean.TRUE.equals(warehouse.getIsActive())) {
            throw ApiException.unprocessable("Kho '" + warehouse.getName() + "' đang ngừng hoạt động");
        }
        Long branchId = warehouse.getBranch().getId();
        Supplier supplier = request.supplierId() == null ? null : findSupplier(request.supplierId(), branchId);
        List<Product> products = findAll(request.productIds());
        Long userId = currentAccount.currentAccountId();
        for (Product p : products) {
            if (p.getStatus() != ProductStatus.DRAFT) {
                throw ApiException.unprocessable("Hàng '" + p.getCode() + "' đã nhập kho hoặc đã bán");
            }
            if (!p.getBranch().getId().equals(branchId)) {
                throw ApiException.unprocessable("Hàng '" + p.getCode() + "' không cùng chi nhánh với kho nhập");
            }
            p.setStatus(ProductStatus.IN_STOCK);
            p.setWarehouse(warehouse);
            if (supplier != null) {
                p.setSupplier(supplier);
            }
            p.setUpdatedBy(userId);
        }
        return toResponses(productRepository.saveAllAndFlush(products));
    }

    /** Ghi nhận đã in tem (thời điểm in gần nhất). */
    @Transactional
    public List<ProductResponse> markTagsPrinted(ProductIdsRequest request) {
        List<Product> products = findAll(request.productIds());
        OffsetDateTime now = OffsetDateTime.now();
        Long userId = currentAccount.currentAccountId();
        products.forEach(p -> {
            p.setTagPrintedAt(now);
            p.setUpdatedBy(userId);
        });
        return toResponses(productRepository.saveAllAndFlush(products));
    }

    /** Các trường sửa được (trừ chi nhánh, mã, trạng thái, kho). */
    private void apply(Product product, ProductRequest request, GoldType goldType) {
        Long branchId = product.getBranch().getId();
        product.setGroup(groupService.find(request.groupId()));
        product.setGoldType(goldType);
        product.setUnit(unitService.find(request.unitId()));
        product.setSupplier(request.supplierId() == null ? null : findSupplier(request.supplierId(), branchId));
        String barcode = Texts.blankToNull(request.barcode());
        if (barcode == null) {
            barcode = product.getBarcode() != null ? product.getBarcode() : generateBarcode(branchId, Set.of());
        } else if (productRepository.existsBarcode(branchId, barcode, product.getId())) {
            throw ApiException.conflict("Mã vạch '" + barcode + "' đã có trong chi nhánh này");
        }
        product.setBarcode(barcode);
        product.setSubCode(Texts.blankToNull(request.subCode()));
        product.setName(request.name().trim());
        product.setVatName(Texts.blankToNull(request.vatName()));
        BigDecimal total = request.totalWeight();
        BigDecimal stone = orZero(request.stoneWeight());
        if (stone.compareTo(total) > 0) {
            throw ApiException.unprocessable("Trọng lượng đá không được lớn hơn tổng trọng lượng");
        }
        product.setTotalWeight(total);
        product.setStoneWeight(stone);
        product.setLaborFee(orZero(request.laborFee()));
        product.setStoneFee(orZero(request.stoneFee()));
        product.setSellPrice(request.sellPrice());
        product.setPurchasePrice(orZero(request.purchasePrice()));
        product.setCostLaborFee(orZero(request.costLaborFee()));
        product.setCostStoneFee(orZero(request.costStoneFee()));
        product.setCapitalCost(orZero(request.capitalCost()));
        product.setNote(Texts.blankToNull(request.note()));
    }

    private static final SecureRandom RANDOM = new SecureRandom();
    private static final String ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // bỏ I, O, 0, 1 cho dễ đọc
    private static final int CODE_LENGTH = 10;
    private static final int BARCODE_LENGTH = 5;

    /**
     * Mã hàng tự tạo, 10 ký tự: chữ cái đầu mỗi từ trong tên nhóm (bỏ dấu, tối đa 4) + năm tháng (yyMM) + ký tự ngẫu nhiên,
     * vd. "Nhẫn trơn" tháng 12/2026 → NT2612K7QX. Thử lại tới khi không trùng trong chi nhánh.
     */
    private String generateCode(Long branchId, String groupName, Set<String> taken) {
        String initials = initials(groupName);
        String head = initials + LocalDate.now().format(DateTimeFormatter.ofPattern("yyMM"));
        for (int i = 0; i < 50; i++) {
            String code = head + random(CODE_LENGTH - head.length());
            if (!taken.contains(code) && !productRepository.existsByBranch_IdAndCodeAndDeletedAtIsNull(branchId, code)) {
                return code;
            }
        }
        throw ApiException.conflict("Không tạo được mã hàng tự động, hãy nhập mã");
    }

    /** Mã vạch tự tạo, 5 ký tự ngẫu nhiên, không trùng trong chi nhánh. */
    private String generateBarcode(Long branchId, Set<String> taken) {
        for (int i = 0; i < 50; i++) {
            String barcode = random(BARCODE_LENGTH);
            if (!taken.contains(barcode) && !productRepository.existsBarcode(branchId, barcode, null)) {
                return barcode;
            }
        }
        throw ApiException.conflict("Không tạo được mã vạch tự động, hãy nhập mã vạch");
    }

    /** "Lắc – vòng bạc" → "LVB"; tối đa 4 chữ; không có chữ nào → "SP". */
    static String initials(String name) {
        String plain = Normalizer.normalize(name, Normalizer.Form.NFD).replaceAll("\\p{M}", "").replace('đ', 'd').replace('Đ', 'D');
        StringBuilder sb = new StringBuilder();
        for (String word : plain.split("[^A-Za-z0-9]+")) {
            if (!word.isEmpty() && sb.length() < 4) {
                sb.append(Character.toUpperCase(word.charAt(0)));
            }
        }
        return sb.isEmpty() ? "SP" : sb.toString();
    }

    private static String random(int length) {
        StringBuilder sb = new StringBuilder(length);
        for (int i = 0; i < length; i++) {
            sb.append(ALPHABET.charAt(RANDOM.nextInt(ALPHABET.length())));
        }
        return sb.toString();
    }

    private List<ProductResponse> toResponses(List<Product> products) {
        Map<Long, String> names = accountNames.namesOf(
                products.stream().flatMap(p -> Stream.of(p.getCreatedBy(), p.getUpdatedBy())).toList());
        return products.stream().map(p -> ProductResponse.of(p, names)).toList();
    }

    private Product find(UUID id) {
        return productRepository.findByUuidAndDeletedAtIsNull(id)
                .orElseThrow(() -> ApiException.notFound("Không tìm thấy hàng hóa"));
    }

    /** Mọi uuid phải là hàng chưa xóa. */
    private List<Product> findAll(List<UUID> ids) {
        Set<UUID> unique = new HashSet<>(ids);
        List<Product> products = productRepository.findByUuidInAndDeletedAtIsNull(unique);
        if (products.size() != unique.size()) {
            throw ApiException.notFound("Có hàng hóa không tồn tại hoặc đã bị xóa");
        }
        return products;
    }

    private Branch findBranch(UUID id) {
        return branchRepository.findByUuidAndDeletedAtIsNull(id)
                .orElseThrow(() -> ApiException.unprocessable("Chi nhánh không tồn tại hoặc đã bị xóa"));
    }

    private Supplier findSupplier(UUID id, Long branchId) {
        Supplier supplier = supplierRepository.findByUuidAndDeletedAtIsNull(id)
                .orElseThrow(() -> ApiException.unprocessable("Nhà cung cấp không tồn tại hoặc đã bị xóa"));
        if (!supplier.getBranch().getId().equals(branchId)) {
            throw ApiException.unprocessable("Nhà cung cấp không cùng chi nhánh với hàng");
        }
        return supplier;
    }

    private static BigDecimal orZero(BigDecimal value) {
        return value == null ? BigDecimal.ZERO : value;
    }
}
