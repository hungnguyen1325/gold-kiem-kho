package vn.futurix.gold.features.inventory.dtos;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PastOrPresent;
import jakarta.validation.constraints.Size;
import vn.futurix.gold.features.inventory.enums.IssueReason;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

/**
 * Lập phiếu xuất kho / chuyển kho / kiểm kho từ các món đã quét.
 *   Xuất kho: reason (bắt buộc), supplierId (khi trả nhà cung cấp).
 *   Chuyển kho: warehouseId = kho nhận (bắt buộc).
 *   Kiểm kho: warehouseId = kho được kiểm (trống = cả chi nhánh); productIds = các món quét thấy (có thể rỗng).
 */
public record StockDocRequest(
        @NotNull(message = "Vui lòng chọn chi nhánh")
        UUID branchId,
        java.time.LocalTime transactionTime,
        @PastOrPresent(message = "Ngày phiếu không được sau hôm nay")
        LocalDate date,
        IssueReason reason,
        UUID supplierId,
        UUID warehouseId,
        UUID groupId,
        UUID employeeId,
        @Size(max = 500, message = "Ghi chú tối đa 500 ký tự")
        String note,
        @NotNull(message = "Thiếu danh sách món")
        @Size(max = 5000, message = "Một phiếu tối đa 5000 món")
        List<UUID> productIds
) {
}
