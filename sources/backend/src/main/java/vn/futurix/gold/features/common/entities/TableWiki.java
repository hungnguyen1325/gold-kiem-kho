package vn.futurix.gold.features.common.entities;

import jakarta.persistence.Column;
import jakarta.persistence.EmbeddedId;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import jakarta.validation.constraints.NotNull;
import lombok.Getter;
import lombok.Setter;
import org.hibernate.annotations.ColumnDefault;

import java.time.OffsetDateTime;

@Getter
@Setter
@Entity
@Table(name = "table_wiki", schema = "common")
public class TableWiki {
    @EmbeddedId
    private TableWikiId id;

    @NotNull
    @Column(name = "description_vi", nullable = false, length = Integer.MAX_VALUE)
    private String descriptionVi;

    @NotNull
    @Column(name = "description_en", nullable = false, length = Integer.MAX_VALUE)
    private String descriptionEn;

    @NotNull
    @ColumnDefault("now()")
    @Column(name = "updated_at", nullable = false)
    private OffsetDateTime updatedAt;


}