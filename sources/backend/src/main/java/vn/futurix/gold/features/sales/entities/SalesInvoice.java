package vn.futurix.gold.features.sales.entities;

import jakarta.persistence.*;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;
import vn.futurix.gold.common.entity.AuditedEntity;
import vn.futurix.gold.features.finance.entities.PaymentMethod;
import vn.futurix.gold.features.finance.entities.PostingRule;
import vn.futurix.gold.features.inventory.entities.Warehouse;
import vn.futurix.gold.features.organization.entities.Branch;
import vn.futurix.gold.features.partner.entities.Customer;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

/** Bảng sales.invoices: hóa đơn mua bán tại quầy của một chi nhánh. */
@Getter
@Setter
@Entity
@Table(name = "invoices", schema = "sales")
public class SalesInvoice extends AuditedEntity {
    @Column(nullable = false, length = 16)
    private String status = "PENDING";
    @Column(name = "settled_at")
    private java.time.OffsetDateTime settledAt;
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "settlement_method_id")
    private PaymentMethod settlementMethod;
    @Column(name = "transaction_time")
    private java.time.LocalTime transactionTime;
    @Column(name = "employee_uuid")
    private java.util.UUID employeeId;
    @Column(name = "employee_name", length = 255)
    private String employeeName;

    @NotNull
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "branch_id", nullable = false, updatable = false)
    private Branch branch;

    /** HD26120001 (10 ký tự): theo chi nhánh, đánh số lại mỗi tháng. */
    @Size(max = 30)
    @NotNull
    @Column(name = "invoice_no", nullable = false, length = 30, updatable = false)
    private String invoiceNo;

    @NotNull
    @Column(name = "invoice_date", nullable = false)
    private LocalDate invoiceDate;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "customer_id")
    private Customer customer;

    @Size(max = 255)
    @Column(name = "customer_name")
    private String customerName;

    @Size(max = 20)
    @Column(name = "customer_phone", length = 20)
    private String customerPhone;

    @Size(max = 255)
    @Column(name = "staff_name")
    private String staffName;

    /** Hình thức bán = định khoản tự động (mặc định BTS). */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "sale_rule_id")
    private PostingRule saleRule;

    /** Hình thức mua = định khoản tự động (mặc định MTS). */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "buy_rule_id")
    private PostingRule buyRule;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "sell_warehouse_id")
    private Warehouse sellWarehouse;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "buy_warehouse_id")
    private Warehouse buyWarehouse;

    @Size(max = 500)
    @Column(name = "note", length = 500)
    private String note;

    @NotNull
    @Column(name = "sell_amount", nullable = false, precision = 24, scale = 6)
    private BigDecimal sellAmount;

    @NotNull
    @Column(name = "buy_amount", nullable = false, precision = 24, scale = 6)
    private BigDecimal buyAmount;

    @NotNull
    @Column(name = "discount_amount", nullable = false, precision = 24, scale = 6)
    private BigDecimal discountAmount;

    @NotNull
    @Column(name = "wastage_amount", nullable = false, precision = 24, scale = 6)
    private BigDecimal wastageAmount;

    /** > 0: khách trả; < 0: cửa hàng trả khách. */
    @NotNull
    @Column(name = "net_amount", nullable = false, precision = 24, scale = 6)
    private BigDecimal netAmount;

    @NotNull
    @Column(name = "transfer_amount", nullable = false, precision = 24, scale = 6)
    private BigDecimal transferAmount;

    @NotNull
    @Column(name = "cash_amount", nullable = false, precision = 24, scale = 6)
    private BigDecimal cashAmount;

    /** Hình thức thanh toán nhận / trả phần chuyển khoản. */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "transfer_method_id")
    private PaymentMethod transferMethod;

    @OneToMany(mappedBy = "invoice", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("lineNo")
    private List<SalesInvoiceLine> lines = new ArrayList<>();
}
