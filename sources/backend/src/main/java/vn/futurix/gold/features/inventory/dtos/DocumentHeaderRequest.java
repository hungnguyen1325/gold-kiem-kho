package vn.futurix.gold.features.inventory.dtos;

import jakarta.validation.constraints.*;
import java.time.*;
import java.util.UUID;

public record DocumentHeaderRequest(
    @NotNull @PastOrPresent LocalDate date,
    LocalTime transactionTime,
    @NotNull UUID employeeId,
    @Size(max = 500) String note
) {}
