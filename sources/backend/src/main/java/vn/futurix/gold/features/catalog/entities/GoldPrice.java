package vn.futurix.gold.features.catalog.entities;

import jakarta.persistence.*;
import jakarta.validation.constraints.NotNull;
import lombok.Getter;
import lombok.Setter;
import org.hibernate.annotations.ColumnDefault;
import org.hibernate.annotations.Generated;
import org.hibernate.generator.EventType;

import java.math.BigDecimal;
import java.time.OffsetDateTime;

/**
 * Bảng catalog.gold_prices: giá vàng (đồng / chỉ). Mỗi lần đổi giá thêm một dòng, không sửa dòng cũ;
 * giá hiện tại = dòng mới nhất đã có hiệu lực.
 */
@Getter
@Setter
@Entity
@Table(name = "gold_prices", schema = "catalog")
public class GoldPrice {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id", nullable = false)
    private Long id;

    @NotNull
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "gold_type_id", nullable = false, updatable = false)
    private GoldType goldType;

    /** Mua vào (lẻ). */
    @NotNull
    @Column(name = "retail_buy_price", nullable = false, precision = 18, scale = 2)
    private BigDecimal retailBuyPrice;

    /** Bán ra (lẻ). */
    @NotNull
    @Column(name = "retail_sell_price", nullable = false, precision = 18, scale = 2)
    private BigDecimal retailSellPrice;

    /** Mua vào (sỉ). */
    @NotNull
    @Column(name = "wholesale_buy_price", nullable = false, precision = 18, scale = 2)
    private BigDecimal wholesaleBuyPrice;

    /** Bán ra (sỉ). */
    @NotNull
    @Column(name = "wholesale_sell_price", nullable = false, precision = 18, scale = 2)
    private BigDecimal wholesaleSellPrice;

    @NotNull
    @Column(name = "effective_at", nullable = false)
    private OffsetDateTime effectiveAt;

    @ColumnDefault("now()")
    @Generated(event = EventType.INSERT)
    @Column(name = "created_at", nullable = false, insertable = false, updatable = false)
    private OffsetDateTime createdAt;

    @Column(name = "created_by", updatable = false)
    private Long createdBy;
}
