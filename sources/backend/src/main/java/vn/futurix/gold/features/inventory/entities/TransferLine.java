package vn.futurix.gold.features.inventory.entities;

import jakarta.persistence.*;
import jakarta.validation.constraints.NotNull;
import lombok.Getter;
import lombok.Setter;
import vn.futurix.gold.features.catalog.entities.Product;

/** Bảng inventory.transfer_lines: một món của phiếu chuyển kho. */
@Getter
@Setter
@Entity
@Table(name = "transfer_lines", schema = "inventory")
public class TransferLine {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id", nullable = false)
    private Long id;

    @NotNull
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "transfer_id", nullable = false, updatable = false)
    private StockTransfer transfer;

    @NotNull
    @Column(name = "line_no", nullable = false)
    private Integer lineNo;

    @NotNull
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "product_id", nullable = false, updatable = false)
    private Product product;

    /** Kho món nằm trước khi chuyển. */
    @NotNull
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "from_warehouse_id", nullable = false, updatable = false)
    private Warehouse fromWarehouse;
}
