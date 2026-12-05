package vn.futurix.gold.features.finance.dtos;

import vn.futurix.gold.features.finance.entities.PaymentMethod;
import vn.futurix.gold.features.finance.enums.PaymentKind;

import java.util.UUID;

public record PaymentMethodResponse(UUID id, String code, String name, PaymentKind kind, String bankName, String bankBin, String accountNumber,
                                    String accountHolder, UUID postingRuleId, String postingRuleCode, int sortOrder, boolean active, String note) {
    public static PaymentMethodResponse of(PaymentMethod m) {
        return new PaymentMethodResponse(m.getUuid(), m.getCode(), m.getName(), m.getKind(), m.getBankName(), m.getBankBin(), m.getAccountNumber(),
                m.getAccountHolder(), m.getPostingRule() == null ? null : m.getPostingRule().getUuid(),
                m.getPostingRule() == null ? null : m.getPostingRule().getCode(), m.getSortOrder(), Boolean.TRUE.equals(m.getIsActive()), m.getNote());
    }
}
