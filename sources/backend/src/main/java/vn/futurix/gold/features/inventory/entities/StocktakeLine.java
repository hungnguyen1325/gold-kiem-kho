package vn.futurix.gold.features.inventory.entities;

import jakarta.persistence.*;
import jakarta.validation.constraints.NotNull;
import lombok.Getter;
import lombok.Setter;
import vn.futurix.gold.features.catalog.entities.Product;
import vn.futurix.gold.features.inventory.enums.StocktakeResult;

/** Bảng inventory.stocktake_lines: kết quả kiểm một món. */
@Getter
@Setter
@Entity
@Table(name = "stocktake_lines", schema = "inventory")
public class StocktakeLine {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id", nullable = false)
    private Long id;

    @NotNull
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "stocktake_id", nullable = false, updatable = false)
    private Stocktake stocktake;

    @NotNull
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "product_id", nullable = false, updatable = false)
    private Product product;

    @NotNull
    @Enumerated(EnumType.STRING)
    @Column(name = "result", nullable = false, length = 10)
    private StocktakeResult result;

    /** Kho sổ sách ghi cho món lúc kiểm. */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "warehouse_id")
    private Warehouse warehouse;
}
