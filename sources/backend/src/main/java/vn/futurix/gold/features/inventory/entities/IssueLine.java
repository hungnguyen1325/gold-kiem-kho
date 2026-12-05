package vn.futurix.gold.features.inventory.entities;

import jakarta.persistence.*;
import jakarta.validation.constraints.NotNull;
import lombok.Getter;
import lombok.Setter;
import vn.futurix.gold.features.catalog.entities.Product;

import java.math.BigDecimal;

/** Bảng inventory.issue_lines: một món của phiếu xuất. */
@Getter
@Setter
@Entity
@Table(name = "issue_lines", schema = "inventory")
public class IssueLine {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id", nullable = false)
    private Long id;

    @NotNull
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "issue_id", nullable = false, updatable = false)
    private StockIssue issue;

    @NotNull
    @Column(name = "line_no", nullable = false)
    private Integer lineNo;

    @NotNull
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "product_id", nullable = false, updatable = false)
    private Product product;

    /** Kho món nằm trước khi xuất. */
    @NotNull
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "warehouse_id", nullable = false, updatable = false)
    private Warehouse warehouse;

    @NotNull
    @Column(name = "capital_cost", nullable = false, precision = 24, scale = 6)
    private BigDecimal capitalCost;
}
