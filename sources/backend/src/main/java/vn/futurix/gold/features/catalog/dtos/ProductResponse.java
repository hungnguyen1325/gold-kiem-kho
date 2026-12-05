package vn.futurix.gold.features.catalog.dtos;

import vn.futurix.gold.features.catalog.entities.Product;
import vn.futurix.gold.features.catalog.enums.ProductStatus;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.Map;
import java.util.UUID;

/** Hàng hóa trả cho client: các id là uuid. Trọng lượng tính bằng chỉ, tiền bằng đồng. */
public record ProductResponse(
        UUID id,
        UUID branchId,
        UUID groupId,
        UUID goldTypeId,
        UUID unitId,
        /** Kho đang chứa; null khi chưa nhập kho. */
        UUID warehouseId,
        UUID supplierId,
        String code,
        String subCode,
        String barcode,
        String name,
        String vatName,
        BigDecimal totalWeight,
        BigDecimal stoneWeight,
        BigDecimal goldWeight,
        BigDecimal laborFee,
        BigDecimal stoneFee,
        BigDecimal sellPrice,
        BigDecimal purchasePrice,
        BigDecimal costLaborFee,
        BigDecimal costStoneFee,
        BigDecimal capitalCost,
        ProductStatus status,
        OffsetDateTime tagPrintedAt,
        String note,
        OffsetDateTime createdAt,
        String createdBy,
        OffsetDateTime updatedAt,
        String updatedBy
) {
    public static ProductResponse of(Product p, Map<Long, String> names) {
        return new ProductResponse(p.getUuid(), p.getBranch().getUuid(), p.getGroup().getUuid(), p.getGoldType().getUuid(), p.getUnit().getUuid(),
                p.getWarehouse() == null ? null : p.getWarehouse().getUuid(), p.getSupplier() == null ? null : p.getSupplier().getUuid(),
                p.getCode(), p.getSubCode(), p.getBarcode(), p.getName(), p.getVatName(),
                p.getTotalWeight(), p.getStoneWeight(), p.getGoldWeight(),
                p.getLaborFee(), p.getStoneFee(), p.getSellPrice(),
                p.getPurchasePrice(), p.getCostLaborFee(), p.getCostStoneFee(), p.getCapitalCost(),
                p.getStatus(), p.getTagPrintedAt(), p.getNote(),
                p.getCreatedAt(), names.get(p.getCreatedBy()), p.getUpdatedAt(), names.get(p.getUpdatedBy()));
    }
}
