package vn.futurix.gold.common.util;

import jakarta.persistence.EntityManager;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.Set;

/**
 * Cấp số chứng từ dạng <đầu><yyMM>-<4 số> (vd. XK2612-0001), nối tiếp số lớn nhất của tháng trong chi nhánh,
 * kể cả chứng từ đã xóa. Khóa theo (loại chứng từ, chi nhánh) tới hết transaction để hai người lưu cùng lúc không trùng số.
 * Phải gọi trong một transaction ghi.
 */
@Component
@RequiredArgsConstructor
public class DocNumbers {

    /** Bảng.cột được phép (tên bảng / cột ghép vào câu SQL nên chỉ nhận danh sách cố định). */
    private static final Set<String> ALLOWED = Set.of(
            "inventory.issues.issue_no", "inventory.transfers.transfer_no", "inventory.stocktakes.stocktake_no",
            "finance.cash_vouchers.voucher_no");

    private final EntityManager em;

    public String next(String table, String column, int lockKey, Long branchId, String head, LocalDate date) {
        if (!ALLOWED.contains(table + "." + column)) {
            throw new IllegalArgumentException("Bảng không được cấp số: " + table + "." + column);
        }
        em.createNativeQuery("select 1 from (select pg_advisory_xact_lock(:k, cast(:b as integer))) x")
                .setParameter("k", lockKey).setParameter("b", branchId).getSingleResult();
        String prefix = head + date.format(DateTimeFormatter.ofPattern("yyMM")) + "-";
        Object max = em.createNativeQuery("select max(" + column + ") from " + table + " where branch_id = :b and " + column + " like :p")
                .setParameter("b", branchId).setParameter("p", prefix + "%").getSingleResult();
        int seq = 1;
        if (max != null) {
            try {
                seq = Integer.parseInt(max.toString().substring(prefix.length())) + 1;
            } catch (NumberFormatException ignored) {
                // Số lạ (sửa tay trong DB): đánh tiếp từ 1, chỉ mục duy nhất sẽ báo nếu trùng.
            }
        }
        return prefix + String.format("%04d", seq);
    }
}
