package vn.futurix.gold.features.auth.services;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.futurix.gold.features.auth.repositories.AccountProfileRepository;
import vn.futurix.gold.features.auth.repositories.AccountRepository;

import java.util.Collection;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * Tên hiển thị của tài khoản cho các cột "Người tạo" / "Người sửa":
 * họ tên trong hồ sơ, chưa có hồ sơ thì tên đăng nhập. Tra một lần cho cả danh sách id.
 */
@Service
@RequiredArgsConstructor
public class AccountNameService {

    private final AccountProfileRepository profileRepository;
    private final AccountRepository accountRepository;

    @Transactional(readOnly = true)
    public Map<Long, String> namesOf(Collection<Long> accountIds) {
        Set<Long> wanted = accountIds.stream().filter(Objects::nonNull).collect(Collectors.toSet());
        if (wanted.isEmpty()) {
            return Map.of();
        }
        Map<Long, String> names = new HashMap<>();
        profileRepository.findAllById(wanted).forEach(p -> {
            if (p.getFullName() != null && !p.getFullName().isBlank()) {
                names.put(p.getId(), p.getFullName());
            }
        });
        Set<Long> missing = new HashSet<>(wanted);
        missing.removeAll(names.keySet());
        if (!missing.isEmpty()) {
            accountRepository.findAllById(missing).forEach(a -> names.put(a.getId(), a.getUsername()));
        }
        return names;
    }
}
