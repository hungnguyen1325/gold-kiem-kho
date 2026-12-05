package vn.futurix.gold.features.auth.services;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import vn.futurix.gold.exceptions.ApiException;
import vn.futurix.gold.features.auth.repositories.AccountRepository;
import vn.futurix.gold.features.auth.enums.AccountStatus;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class ResponsibleEmployeeService {
    private final AccountRepository accounts;
    private final AccountNameService names;

    public String requireName(UUID id) {
        if (id == null) throw ApiException.unprocessable("Vui lòng chọn nhân viên phụ trách");
        var account = accounts.findByUuidAndDeletedAtIsNull(id)
                .orElseThrow(() -> ApiException.unprocessable("Nhân viên không tồn tại"));
        if (account.getStatus() != AccountStatus.ACTIVE) throw ApiException.unprocessable("Nhân viên đã ngừng hoạt động");
        return names.namesOf(List.of(account.getId())).getOrDefault(account.getId(), account.getUsername());
    }
}
