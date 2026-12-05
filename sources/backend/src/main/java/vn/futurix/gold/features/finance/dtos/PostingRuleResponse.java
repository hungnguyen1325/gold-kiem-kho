package vn.futurix.gold.features.finance.dtos;

import vn.futurix.gold.features.finance.entities.PostingRule;

import java.util.UUID;

public record PostingRuleResponse(UUID id, String code, String name, UUID accountId, String accountCode, boolean useSell, boolean useBuy,
                                  boolean active, String note) {
    public static PostingRuleResponse of(PostingRule r) {
        return new PostingRuleResponse(r.getUuid(), r.getCode(), r.getName(),
                r.getAccount() == null ? null : r.getAccount().getUuid(), r.getAccount() == null ? null : r.getAccount().getCode(),
                Boolean.TRUE.equals(r.getUseSell()), Boolean.TRUE.equals(r.getUseBuy()), Boolean.TRUE.equals(r.getIsActive()), r.getNote());
    }
}
