package vn.futurix.gold.features.partner.entities;

import jakarta.persistence.*;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;
import org.hibernate.annotations.ColumnDefault;
import vn.futurix.gold.common.entity.AuditedEntity;

/** Bảng partner.customer_groups: nhóm khách hàng, dùng chung cho mọi chi nhánh. */
@Getter
@Setter
@Entity
@Table(name = "customer_groups", schema = "partner")
public class CustomerGroup extends AuditedEntity {
    @Size(max = 50)
    @NotNull
    @Column(name = "code", nullable = false, length = 50)
    private String code;

    @Size(max = 255)
    @NotNull
    @Column(name = "name", nullable = false)
    private String name;

    @Size(max = 500)
    @Column(name = "description", length = 500)
    private String description;
}
