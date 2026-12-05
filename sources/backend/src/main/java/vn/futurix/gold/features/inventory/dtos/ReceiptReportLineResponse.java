package vn.futurix.gold.features.inventory.dtos;

import vn.futurix.gold.features.inventory.entities.ReceiptLine;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

/**
 * Một dòng phiếu nhập kèm thông tin đầu phiếu, dùng cho báo cáo nhập kho
 * (bảng kê phiếu nhập và tổng hợp hàng nhập).
 */
public record ReceiptReportLineResponse(
        UUID receiptId,
        String receiptNo,
        LocalDate receiptDate,
        UUID supplierId,
        String supplierName,
        UUID warehouseId,
        String warehouseName,
        String note,
        BigDecimal totalCost,
        BigDecimal cashPaidCost,
        BigDecimal transferPaidCost,
        int lineNo,
        UUID productId,
        UUID productGroupId,
        String productGroupName,
        String code,
        String subCode,
        String name,
        String goldTypeCode,
        String goldTypeName,
        BigDecimal totalWeight,
        BigDecimal stoneWeight,
        BigDecimal goldWeight,
        BigDecimal purchasePrice,
        BigDecimal costLaborFee,
        BigDecimal costStoneFee,
        BigDecimal sellPrice,
        BigDecimal laborFee,
        BigDecimal stoneFee,
        BigDecimal capitalCost
) {
    public static ReceiptReportLineResponse of(ReceiptLine line) {
        var receipt = line.getReceipt();
        var product = line.getProduct();
        var group = product.getGroup();
        var gold = product.getGoldType();
        return new ReceiptReportLineResponse(
                receipt.getUuid(), receipt.getReceiptNo(), receipt.getReceiptDate(),
                receipt.getSupplier() == null ? null : receipt.getSupplier().getUuid(),
                receipt.getSupplier() == null ? null : receipt.getSupplier().getName(),
                receipt.getWarehouse().getUuid(), receipt.getWarehouse().getName(),
                receipt.getNote(), receipt.getTotalCost(), receipt.getCashPaidCost(), receipt.getTransferPaidCost(),
                line.getLineNo(),
                product.getUuid(), group.getUuid(), group.getName(),
                product.getCode(), product.getSubCode(), product.getName(),
                gold.getCode(), gold.getName(),
                product.getTotalWeight(), product.getStoneWeight(), product.getGoldWeight(),
                product.getPurchasePrice(), product.getCostLaborFee(), product.getCostStoneFee(),
                product.getSellPrice(), product.getLaborFee(), product.getStoneFee(),
                line.getCapitalCost());
    }
}
