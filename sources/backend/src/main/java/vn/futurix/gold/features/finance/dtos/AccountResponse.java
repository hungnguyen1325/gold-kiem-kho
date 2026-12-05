package vn.futurix.gold.features.finance.dtos;

import vn.futurix.gold.features.finance.entities.LedgerAccount;

import java.util.UUID;

public record AccountResponse(UUID id, String code, String name, UUID parentId, boolean ledger, boolean debt, boolean active, String note) {
    public static AccountResponse of(LedgerAccount a) {
        return new AccountResponse(a.getUuid(), a.getCode(), a.getName(), a.getParent() == null ? null : a.getParent().getUuid(),
                Boolean.TRUE.equals(a.getIsLedger()), Boolean.TRUE.equals(a.getIsDebt()), Boolean.TRUE.equals(a.getIsActive()), a.getNote());
    }
}
