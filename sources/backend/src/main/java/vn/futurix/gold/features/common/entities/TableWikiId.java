package vn.futurix.gold.features.common.entities;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.EqualsAndHashCode;
import lombok.Getter;
import lombok.Setter;

import java.io.Serial;
import java.io.Serializable;

@Getter
@Setter
@EqualsAndHashCode
@Embeddable
public class TableWikiId implements Serializable {
    @Serial
    private static final long serialVersionUID = -4138075517976967057L;
    @Size(max = 63)
    @NotNull
    @Column(name = "schema_name", nullable = false, length = 63)
    private String schemaName;

    @Size(max = 63)
    @NotNull
    @Column(name = "table_name", nullable = false, length = 63)
    private String tableName;


}