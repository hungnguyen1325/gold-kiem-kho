package vn.futurix.gold.common.entity;

import jakarta.persistence.Column;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.MappedSuperclass;
import lombok.Getter;
import lombok.Setter;
import org.hibernate.annotations.ColumnDefault;
import org.hibernate.annotations.Generated;
import org.hibernate.generator.EventType;

import java.time.OffsetDateTime;
import java.util.UUID;

/**
 * Các cột chung của bảng danh mục: id nội bộ, uuid (đưa ra ngoài), kiểm vết và xóa mềm.
 * uuid, created_at, updated_at do DB sinh (uuidv7(), now(), trigger trg_touch_updated_at); Hibernate đọc lại sau khi ghi.
 */
@Getter
@Setter
@MappedSuperclass
public abstract class AuditedEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id", nullable = false)
    private Long id;

    @ColumnDefault("uuidv7()")
    @Generated(event = EventType.INSERT)
    @Column(name = "uuid", nullable = false, insertable = false, updatable = false)
    private UUID uuid;

    @ColumnDefault("now()")
    @Generated(event = EventType.INSERT)
    @Column(name = "created_at", nullable = false, insertable = false, updatable = false)
    private OffsetDateTime createdAt;

    @Column(name = "created_by", updatable = false)
    private Long createdBy;

    @ColumnDefault("now()")
    @Generated(event = {EventType.INSERT, EventType.UPDATE})
    @Column(name = "updated_at", nullable = false, insertable = false, updatable = false)
    private OffsetDateTime updatedAt;

    @Column(name = "updated_by")
    private Long updatedBy;

    @Column(name = "deleted_at")
    private OffsetDateTime deletedAt;

    @Column(name = "deleted_by")
    private Long deletedBy;

    /** Người tạo = người sửa = `accountId` (dòng mới). */
    public void createdBy(Long accountId) {
        this.createdBy = accountId;
        this.updatedBy = accountId;
    }

    /** Xóa mềm. */
    public void softDelete(Long accountId) {
        this.deletedAt = OffsetDateTime.now();
        this.deletedBy = accountId;
        this.updatedBy = accountId;
    }
}
