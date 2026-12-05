package vn.futurix.gold.features.catalog.entities;

import jakarta.persistence.*;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;
import org.hibernate.annotations.ColumnDefault;
import vn.futurix.gold.common.entity.AuditedEntity;

import java.math.BigDecimal;

/** Bảng catalog.gold_types: tuổi vàng (9999, 18K, bạc…). */
@Getter
@Setter
@Entity
@Table(name = "gold_types", schema = "catalog")
public class GoldType extends AuditedEntity {
    /** '9999', '18K'…: hiện trên lưới và tem. */
    @Size(max = 50)
    @NotNull
    @Column(name = "code", nullable = false, length = 50)
    private String code;

    @Size(max = 255)
    @NotNull
    @Column(name = "name", nullable = false)
    private String name;

    /** Hàm lượng ‰ (999.90, 750.00…). */
    @NotNull
    @Column(name = "purity", nullable = false, precision = 6, scale = 2)
    private BigDecimal purity;

    @NotNull
    @ColumnDefault("0")
    @Column(name = "sort_order", nullable = false)
    private Integer sortOrder;

    @NotNull
    @ColumnDefault("true")
    @Column(name = "is_active", nullable = false)
    private Boolean isActive;
}
