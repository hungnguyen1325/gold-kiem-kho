package vn.futurix.gold.features.catalog.services;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.futurix.gold.exceptions.ApiException;
import vn.futurix.gold.features.auth.services.AccountNameService;
import vn.futurix.gold.features.auth.services.CurrentAccountService;
import vn.futurix.gold.features.catalog.dtos.GoldPriceBoardRequest;
import vn.futurix.gold.features.catalog.dtos.GoldPriceResponse;
import vn.futurix.gold.features.catalog.dtos.GoldTypeRequest;
import vn.futurix.gold.features.catalog.dtos.GoldTypeResponse;
import vn.futurix.gold.features.catalog.entities.GoldPrice;
import vn.futurix.gold.features.catalog.entities.GoldType;
import vn.futurix.gold.features.catalog.repositories.GoldPriceRepository;
import vn.futurix.gold.features.catalog.repositories.GoldTypeRepository;
import vn.futurix.gold.features.catalog.repositories.ProductGroupRepository;
import vn.futurix.gold.features.catalog.repositories.ProductRepository;

import java.time.OffsetDateTime;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.Stream;

/**
 * Tuổi vàng (catalog.gold_types) và bảng giá (catalog.gold_prices).
 * Mã tuổi vàng duy nhất, không đổi sau khi lưu; không xóa tuổi vàng đang có hàng hoặc nhóm hàng dùng.
 * Giá không sửa: mỗi lần cập nhật thêm một dòng giá mới, dòng cũ là lịch sử.
 */
@Service
@RequiredArgsConstructor
public class GoldTypeService {

    private final GoldTypeRepository goldTypeRepository;
    private final GoldPriceRepository priceRepository;
    private final ProductRepository productRepository;
    private final ProductGroupRepository groupRepository;
    private final CurrentAccountService currentAccount;
    private final AccountNameService accountNames;

    /** Mọi tuổi vàng, kèm giá hiện tại. */
    @Transactional(readOnly = true)
    public List<GoldTypeResponse> list() {
        return toResponses(goldTypeRepository.findByDeletedAtIsNullOrderBySortOrderAscCodeAsc());
    }

    @Transactional(readOnly = true)
    public GoldTypeResponse get(UUID id) {
        return toResponses(List.of(find(id))).getFirst();
    }

    @Transactional
    public GoldTypeResponse create(GoldTypeRequest request) {
        String code = request.code().trim();
        if (goldTypeRepository.existsByCodeAndDeletedAtIsNull(code)) {
            throw ApiException.conflict("Mã tuổi vàng '" + code + "' đã tồn tại");
        }
        GoldType type = new GoldType();
        type.setCode(code);
        type.setName(request.name().trim());
        type.setPurity(request.purity());
        type.setSortOrder(request.sortOrder() != null ? request.sortOrder() : goldTypeRepository.maxSortOrder() + 1);
        type.setIsActive(request.active() == null || request.active());
        type.createdBy(currentAccount.currentAccountId());
        return toResponses(List.of(goldTypeRepository.saveAndFlush(type))).getFirst();
    }

    @Transactional
    public GoldTypeResponse update(UUID id, GoldTypeRequest request) {
        GoldType type = find(id);
        if (!request.code().trim().equals(type.getCode())) {
            throw ApiException.unprocessable("Mã tuổi vàng đã lưu không được sửa");
        }
        type.setName(request.name().trim());
        type.setPurity(request.purity());
        if (request.sortOrder() != null) {
            type.setSortOrder(request.sortOrder());
        }
        if (request.active() != null) {
            type.setIsActive(request.active());
        }
        type.setUpdatedBy(currentAccount.currentAccountId());
        return toResponses(List.of(goldTypeRepository.saveAndFlush(type))).getFirst();
    }

    @Transactional
    public void delete(UUID id) {
        GoldType type = find(id);
        if (productRepository.existsByGoldType_IdAndDeletedAtIsNull(type.getId())) {
            throw ApiException.unprocessable("Tuổi vàng '" + type.getCode() + "' đang có hàng hóa dùng, hãy ngừng dùng thay vì xóa");
        }
        if (groupRepository.existsByDefaultGoldType_IdAndDeletedAtIsNull(type.getId())) {
            throw ApiException.unprocessable("Tuổi vàng '" + type.getCode() + "' đang là tuổi vàng gợi ý của nhóm hàng, hãy đổi ở nhóm hàng trước");
        }
        type.softDelete(currentAccount.currentAccountId());
        goldTypeRepository.saveAndFlush(type);
    }

    /** Lịch sử giá (mới nhất trước, tối đa 200 dòng). */
    @Transactional(readOnly = true)
    public List<GoldPriceResponse> history(UUID id) {
        List<GoldPrice> prices = priceRepository.findTop200ByGoldType_IdOrderByEffectiveAtDesc(find(id).getId());
        Map<Long, String> names = accountNames.namesOf(prices.stream().map(GoldPrice::getCreatedBy).toList());
        return prices.stream().map(p -> GoldPriceResponse.of(p, names)).toList();
    }

    /** Cập nhật bảng giá: thêm một dòng giá cho mỗi tuổi vàng, cùng thời điểm hiệu lực (bỏ trống = ngay bây giờ). */
    @Transactional
    public List<GoldTypeResponse> updatePrices(GoldPriceBoardRequest request) {
        OffsetDateTime effectiveAt = (request.effectiveAt() != null ? request.effectiveAt() : OffsetDateTime.now()).truncatedTo(ChronoUnit.SECONDS);
        Long userId = currentAccount.currentAccountId();
        Set<UUID> seen = new HashSet<>();
        List<GoldPrice> rows = new ArrayList<>();
        for (GoldPriceBoardRequest.Item item : request.items()) {
            if (!seen.add(item.goldTypeId())) {
                throw ApiException.unprocessable("Một tuổi vàng xuất hiện hai lần trong bảng giá");
            }
            GoldType type = find(item.goldTypeId());
            if (priceRepository.existsByGoldType_IdAndEffectiveAt(type.getId(), effectiveAt)) {
                throw ApiException.conflict("Tuổi vàng '" + type.getCode() + "' đã có giá tại thời điểm này");
            }
            GoldPrice price = new GoldPrice();
            price.setGoldType(type);
            price.setRetailBuyPrice(item.retailBuyPrice());
            price.setRetailSellPrice(item.retailSellPrice());
            price.setWholesaleBuyPrice(item.wholesaleBuyPrice());
            price.setWholesaleSellPrice(item.wholesaleSellPrice());
            price.setEffectiveAt(effectiveAt);
            price.setCreatedBy(userId);
            rows.add(price);
        }
        priceRepository.saveAllAndFlush(rows);
        return list();
    }

    /** Tuổi vàng chưa xóa (dùng khi gán cho hàng hóa / nhóm hàng). */
    public GoldType find(UUID id) {
        return goldTypeRepository.findByUuidAndDeletedAtIsNull(id)
                .orElseThrow(() -> ApiException.notFound("Không tìm thấy tuổi vàng"));
    }

    private List<GoldTypeResponse> toResponses(List<GoldType> types) {
        Map<Long, GoldPrice> current = priceRepository.findCurrent(OffsetDateTime.now()).stream()
                .collect(Collectors.toMap(p -> p.getGoldType().getId(), Function.identity(), (a, b) -> a));
        Map<Long, String> names = accountNames.namesOf(Stream.concat(
                types.stream().flatMap(t -> Stream.of(t.getCreatedBy(), t.getUpdatedBy())),
                current.values().stream().map(GoldPrice::getCreatedBy)).toList());
        return types.stream().map(t -> {
            GoldPrice p = current.get(t.getId());
            return GoldTypeResponse.of(t, p == null ? null : GoldPriceResponse.of(p, names), names);
        }).toList();
    }
}
