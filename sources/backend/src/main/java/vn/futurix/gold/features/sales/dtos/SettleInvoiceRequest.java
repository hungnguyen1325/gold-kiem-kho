package vn.futurix.gold.features.sales.dtos;

import jakarta.validation.constraints.NotNull;
import java.util.UUID;

public record SettleInvoiceRequest(@NotNull UUID paymentMethodId, @NotNull UUID employeeId) {}
