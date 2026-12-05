package vn.futurix.gold.features.finance.controllers;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import vn.futurix.gold.common.response.Success;
import vn.futurix.gold.features.finance.dtos.*;
import vn.futurix.gold.features.finance.services.AccountingService;

import java.util.List;
import java.util.UUID;

/** Danh mục kế toán: /api/ledger-accounts, /api/posting-rules, /api/payment-methods. {id} là uuid. */
@RestController
@RequiredArgsConstructor
public class AccountingController {

    private final AccountingService service;

    @GetMapping("/ledger-accounts")
    public ResponseEntity<Success<List<AccountResponse>>> accounts() {
        return ResponseEntity.ok(Success.of(service.accounts()));
    }

    @PostMapping("/ledger-accounts")
    public ResponseEntity<Success<AccountResponse>> createAccount(@Valid @RequestBody AccountRequest request) {
        return ResponseEntity.status(201).body(Success.of("Đã thêm tài khoản", service.createAccount(request)));
    }

    @PutMapping("/ledger-accounts/{id}")
    public ResponseEntity<Success<AccountResponse>> updateAccount(@PathVariable UUID id, @Valid @RequestBody AccountRequest request) {
        return ResponseEntity.ok(Success.of("Đã cập nhật tài khoản", service.updateAccount(id, request)));
    }

    @DeleteMapping("/ledger-accounts/{id}")
    public ResponseEntity<Success<Void>> deleteAccount(@PathVariable UUID id) {
        service.deleteAccount(id);
        return ResponseEntity.ok(Success.of("Đã xóa tài khoản", null));
    }

    @GetMapping("/posting-rules")
    public ResponseEntity<Success<List<PostingRuleResponse>>> rules() {
        return ResponseEntity.ok(Success.of(service.rules()));
    }

    @PostMapping("/posting-rules")
    public ResponseEntity<Success<PostingRuleResponse>> createRule(@Valid @RequestBody PostingRuleRequest request) {
        return ResponseEntity.status(201).body(Success.of("Đã thêm định khoản", service.createRule(request)));
    }

    @PutMapping("/posting-rules/{id}")
    public ResponseEntity<Success<PostingRuleResponse>> updateRule(@PathVariable UUID id, @Valid @RequestBody PostingRuleRequest request) {
        return ResponseEntity.ok(Success.of("Đã cập nhật định khoản", service.updateRule(id, request)));
    }

    @DeleteMapping("/posting-rules/{id}")
    public ResponseEntity<Success<Void>> deleteRule(@PathVariable UUID id) {
        service.deleteRule(id);
        return ResponseEntity.ok(Success.of("Đã xóa định khoản", null));
    }

    @GetMapping("/payment-methods")
    public ResponseEntity<Success<List<PaymentMethodResponse>>> methods() {
        return ResponseEntity.ok(Success.of(service.methods()));
    }

    @PostMapping("/payment-methods")
    public ResponseEntity<Success<PaymentMethodResponse>> createMethod(@Valid @RequestBody PaymentMethodRequest request) {
        return ResponseEntity.status(201).body(Success.of("Đã thêm hình thức thanh toán", service.createMethod(request)));
    }

    @PutMapping("/payment-methods/{id}")
    public ResponseEntity<Success<PaymentMethodResponse>> updateMethod(@PathVariable UUID id, @Valid @RequestBody PaymentMethodRequest request) {
        return ResponseEntity.ok(Success.of("Đã cập nhật hình thức thanh toán", service.updateMethod(id, request)));
    }

    @DeleteMapping("/payment-methods/{id}")
    public ResponseEntity<Success<Void>> deleteMethod(@PathVariable UUID id) {
        service.deleteMethod(id);
        return ResponseEntity.ok(Success.of("Đã xóa hình thức thanh toán", null));
    }
}
