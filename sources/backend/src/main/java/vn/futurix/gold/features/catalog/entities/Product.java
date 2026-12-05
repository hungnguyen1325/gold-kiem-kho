package vn.futurix.gold.features.catalog.entities;

import jakarta.persistence.*;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;
import org.hibernate.annotations.ColumnDefault;
import vn.futurix.gold.common.entity.AuditedEntity;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import org.hibernate.annotations.Generated;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.generator.EventType;
import org.hibernate.type.SqlTypes;
import vn.futurix.gold.features.catalog.enums.ProductStatus;
import vn.futurix.gold.features.inventory.entities.Warehouse;
import vn.futurix.gold.features.organization.entities.Branch;
import vn.futurix.gold.features.partner.entities.Supplier;

/** Bảng catalog.products: mỗi dòng là một món hàng có tem, thuộc riêng một chi nhánh. TL vàng = tổng − đá (DB tính). */
@Getter
@Setter
@Entity
@Table(name = "products", schema = "catalog")
public class Product extends AuditedEntity {
    /** Chi nhánh sở hữu; không đổi sau khi tạo. */
    @NotNull
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "branch_id", nullable = false, updatable = false)
    private Branch branch;

    @NotNull
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "group_id", nullable = false)
    private ProductGroup group;

    /** Tuổi vàng. */
    @NotNull
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "gold_type_id", nullable = false)
    private GoldType goldType;

    /** Kho đang chứa (bắt buộc khi IN_STOCK). */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "warehouse_id")
    private Warehouse warehouse;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "supplier_id")
    private Supplier supplier;

    @Column(name = "image_id")
    private Long imageId;

    @Size(max = 50)
    @NotNull
    @Column(name = "code", nullable = false, length = 50)
    private String code;

    @Size(max = 50)
    @Column(name = "sub_code", length = 50)
    private String subCode;

    @Size(max = 100)
    @Column(name = "barcode", length = 100)
    private String barcode;

    @Size(max = 255)
    @NotNull
    @Column(name = "name", nullable = false)
    private String name;

    /** Tên in trên hóa đơn VAT. */
    @Size(max = 255)
    @Column(name = "vat_name")
    private String vatName;

    @NotNull
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "unit_id", nullable = false)
    private Unit unit;

    /** Tổng trọng lượng (chỉ). */
    @NotNull
    @ColumnDefault("0")
    @Column(name = "total_weight", precision = 18, scale = 4, nullable = false)
    private BigDecimal totalWeight;

    @NotNull
    @ColumnDefault("0")
    @Column(name = "stone_weight", precision = 18, scale = 4, nullable = false)
    private BigDecimal stoneWeight;

    /** = tổng − đá; cột tính sẵn trong DB. */
    @Generated(event = {EventType.INSERT, EventType.UPDATE})
    @Column(name = "gold_weight", precision = 18, scale = 4, insertable = false, updatable = false)
    private BigDecimal goldWeight;

    /** Tiền công. */
    @NotNull
    @ColumnDefault("0")
    @Column(name = "labor_fee", precision = 18, scale = 2, nullable = false)
    private BigDecimal laborFee;

    /** Tiền đá. */
    @NotNull
    @ColumnDefault("0")
    @Column(name = "stone_fee", precision = 18, scale = 2, nullable = false)
    private BigDecimal stoneFee;

    /** Giá bán. */
    @Column(name = "sell_price", precision = 18, scale = 2)
    private BigDecimal sellPrice;

    /** Giá mua vào (giá gốc). */
    @NotNull
    @ColumnDefault("0")
    @Column(name = "purchase_price", precision = 18, scale = 2, nullable = false)
    private BigDecimal purchasePrice;

    @NotNull
    @ColumnDefault("0")
    @Column(name = "cost_labor_fee", precision = 18, scale = 2, nullable = false)
    private BigDecimal costLaborFee;

    @NotNull
    @ColumnDefault("0")
    @Column(name = "cost_stone_fee", precision = 18, scale = 2, nullable = false)
    private BigDecimal costStoneFee;

    /** Tiền vốn. */
    @NotNull
    @ColumnDefault("0")
    @Column(name = "capital_cost", precision = 24, scale = 6, nullable = false)
    private BigDecimal capitalCost;

    @NotNull
    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.NAMED_ENUM)
    @ColumnDefault("'DRAFT'")
    @Column(name = "status", nullable = false)
    private ProductStatus status;

    /** Lần in tem gần nhất; NULL = chưa in. */
    @Column(name = "tag_printed_at")
    private OffsetDateTime tagPrintedAt;

    @Size(max = 500)
    @Column(name = "note", length = 500)
    private String note;
}
