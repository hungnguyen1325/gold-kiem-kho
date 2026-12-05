package vn.futurix.gold.features.partner.entities;

import jakarta.persistence.*;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;
import org.hibernate.annotations.ColumnDefault;
import vn.futurix.gold.common.entity.AuditedEntity;

import vn.futurix.gold.features.organization.entities.Branch;

/** Bảng partner.suppliers: nhà cung cấp, thuộc riêng một chi nhánh. */
@Getter
@Setter
@Entity
@Table(name = "suppliers", schema = "partner")
public class Supplier extends AuditedEntity {
    /** Chi nhánh sở hữu; không đổi sau khi tạo. */
    @NotNull
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "branch_id", nullable = false, updatable = false)
    private Branch branch;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "group_id")
    private SupplierGroup group;

    @Size(max = 50)
    @NotNull
    @Column(name = "code", nullable = false, length = 50)
    private String code;

    @Size(max = 255)
    @NotNull
    @Column(name = "name", nullable = false)
    private String name;

    /** Người liên hệ. */
    @Size(max = 255)
    @Column(name = "contact_person")
    private String contactPerson;

    @Size(max = 20)
    @Column(name = "phone", length = 20)
    private String phone;

    @Size(max = 255)
    @Column(name = "email")
    private String email;

    @Size(max = 500)
    @Column(name = "address", length = 500)
    private String address;

    @Size(max = 20)
    @Column(name = "tax_code", length = 20)
    private String taxCode;

    @Size(max = 500)
    @Column(name = "note", length = 500)
    private String note;

    @NotNull
    @ColumnDefault("true")
    @Column(name = "is_active", nullable = false)
    private Boolean isActive;
}
