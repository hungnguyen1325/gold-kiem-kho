package vn.futurix.gold.features.sales.entities;

import jakarta.persistence.*;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;
import vn.futurix.gold.features.catalog.entities.Product;
import vn.futurix.gold.features.sales.enums.InvoiceLineKind;

import java.math.BigDecimal;

/** Bảng sales.invoice_lines: một dòng bán (món có tem) hoặc mua vào của hóa đơn. */
@Getter
@Setter
@Entity
@Table(name = "invoice_lines", schema = "sales")
public class SalesInvoiceLine {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id", nullable = false)
    private Long id;

    @NotNull
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "invoice_id", nullable = false, updatable = false)
    private SalesInvoice invoice;

    @NotNull
    @Column(name = "line_no", nullable = false)
    private Integer lineNo;

    @NotNull
    @Enumerated(EnumType.STRING)
    @Column(name = "kind", nullable = false, length = 4)
    private InvoiceLineKind kind;

    /** Món đã bán (dòng SELL); null với hàng mua vào. */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "product_id")
    private Product product;

    @NotNull
    @Size(max = 50)
    @Column(name = "code", nullable = false, length = 50)
    private String code;

    @Size(max = 50)
    @Column(name = "sub_code", length = 50)
    private String subCode;

    @NotNull
    @Size(max = 255)
    @Column(name = "name", nullable = false)
    private String name;

    @Size(max = 50)
    @Column(name = "gold_type_code", length = 50)
    private String goldTypeCode;

    @NotNull
    @Column(name = "qty", nullable = false)
    private Integer qty;

    @NotNull
    @Column(name = "total_weight", nullable = false, precision = 18, scale = 4)
    private BigDecimal totalWeight;

    @NotNull
    @Column(name = "stone_weight", nullable = false, precision = 18, scale = 4)
    private BigDecimal stoneWeight;

    @NotNull
    @Column(name = "price", nullable = false, precision = 18, scale = 2)
    private BigDecimal price;

    @NotNull
    @Column(name = "labor_fee", nullable = false, precision = 18, scale = 2)
    private BigDecimal laborFee;

    @NotNull
    @Column(name = "stone_fee", nullable = false, precision = 18, scale = 2)
    private BigDecimal stoneFee;

    @NotNull
    @Column(name = "amount", nullable = false, precision = 24, scale = 6)
    private BigDecimal amount;

    @Size(max = 500)
    @Column(name = "note", length = 500)
    private String note;
}
