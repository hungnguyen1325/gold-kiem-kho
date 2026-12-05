package vn.futurix.gold.features.catalog.entities;

import jakarta.persistence.*;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;
import org.hibernate.annotations.ColumnDefault;
import vn.futurix.gold.common.entity.AuditedEntity;
import vn.futurix.gold.features.catalog.enums.PricingMethod;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

/** Bảng catalog.product_groups: cây nhóm hàng nhiều cấp, dùng chung cho mọi chi nhánh. */
@Getter
@Setter
@Entity
@Table(name = "product_groups", schema = "catalog")
public class ProductGroup extends AuditedEntity {
    /** NULL = nhóm gốc. */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "parent_id")
    private ProductGroup parent;

    @Size(max = 50)
    @NotNull
    @Column(name = "code", nullable = false, length = 50)
    private String code;

    @Size(max = 255)
    @NotNull
    @Column(name = "name", nullable = false)
    private String name;

    /** Đầu mã cho hàng mới: 'NU18' -> NU18-00521. */
    @Size(max = 20)
    @Column(name = "product_code_prefix", length = 20)
    private String productCodePrefix;

    @NotNull
    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.NAMED_ENUM)
    @ColumnDefault("'GOLD_WEIGHT'")
    @Column(name = "pricing_method", nullable = false)
    private PricingMethod pricingMethod;

    /** Tuổi vàng gợi ý khi thêm hàng vào nhóm. */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "default_gold_type_id")
    private GoldType defaultGoldType;

    @NotNull
    @ColumnDefault("0")
    @Column(name = "sort_order", nullable = false)
    private Integer sortOrder;

    @Size(max = 500)
    @Column(name = "description", length = 500)
    private String description;
}
