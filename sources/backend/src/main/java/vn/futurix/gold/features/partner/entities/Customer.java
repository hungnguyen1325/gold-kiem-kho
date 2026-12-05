package vn.futurix.gold.features.partner.entities;

import jakarta.persistence.*;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;
import org.hibernate.annotations.ColumnDefault;
import vn.futurix.gold.common.entity.AuditedEntity;

import java.time.LocalDate;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;
import vn.futurix.gold.features.common.enums.Gender;
import vn.futurix.gold.features.organization.entities.Branch;

/** Bảng partner.customers: khách hàng, thuộc riêng một chi nhánh. */
@Getter
@Setter
@Entity
@Table(name = "customers", schema = "partner")
public class Customer extends AuditedEntity {
    /** Chi nhánh sở hữu; không đổi sau khi tạo. */
    @NotNull
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "branch_id", nullable = false, updatable = false)
    private Branch branch;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "group_id")
    private CustomerGroup group;

    /** Mã khách: mặc định là số điện thoại. */
    @Size(max = 50)
    @NotNull
    @Column(name = "code", nullable = false, length = 50)
    private String code;

    @Size(max = 255)
    @NotNull
    @Column(name = "full_name", nullable = false)
    private String fullName;

    @Size(max = 20)
    @Column(name = "phone", length = 20)
    private String phone;

    @Size(max = 255)
    @Column(name = "email")
    private String email;

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.NAMED_ENUM)
    @Column(name = "gender")
    private Gender gender;

    @Column(name = "birth_date")
    private LocalDate birthDate;

    @Size(max = 500)
    @Column(name = "address", length = 500)
    private String address;

    /** Số căn cước. */
    @Size(max = 20)
    @Column(name = "id_card_number", length = 20)
    private String idCardNumber;

    @Column(name = "id_card_issued_date")
    private LocalDate idCardIssuedDate;

    @Size(max = 255)
    @Column(name = "id_card_issued_place")
    private String idCardIssuedPlace;

    @Column(name = "id_card_front_image_id")
    private Long idCardFrontImageId;

    @Column(name = "id_card_back_image_id")
    private Long idCardBackImageId;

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
