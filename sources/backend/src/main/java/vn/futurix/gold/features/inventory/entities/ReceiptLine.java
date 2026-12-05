package vn.futurix.gold.features.inventory.entities;

import jakarta.persistence.*;
import jakarta.validation.constraints.NotNull;
import lombok.Getter;
import lombok.Setter;
import vn.futurix.gold.features.catalog.entities.Product;

import java.math.BigDecimal;

/** Bảng inventory.receipt_lines: một món hàng được tạo và nhập kho bởi phiếu nhập. */
@Getter
@Setter
@Entity
@Table(name = "receipt_lines", schema = "inventory")
public class ReceiptLine {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id", nullable = false)
    private Long id;

    @NotNull
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "receipt_id", nullable = false, updatable = false)
    private Receipt receipt;

    @NotNull
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "product_id", nullable = false, updatable = false)
    private Product product;

    /** Thứ tự dòng trên phiếu, từ 1. */
    @NotNull
    @Column(name = "line_no", nullable = false)
    private Integer lineNo;

    /** Tiền vốn của món lúc nhập. */
    @NotNull
    @Column(name = "capital_cost", nullable = false, precision = 24, scale = 6)
    private BigDecimal capitalCost;
}
