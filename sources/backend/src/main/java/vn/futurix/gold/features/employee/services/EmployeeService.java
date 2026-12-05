package vn.futurix.gold.features.employee.services;

import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.futurix.gold.common.util.Texts;
import vn.futurix.gold.exceptions.ApiException;
import vn.futurix.gold.features.auth.entities.Account;
import vn.futurix.gold.features.auth.entities.AccountProfile;
import vn.futurix.gold.features.auth.enums.AccountStatus;
import vn.futurix.gold.features.auth.repositories.AccountProfileRepository;
import vn.futurix.gold.features.auth.repositories.AccountRepository;
import vn.futurix.gold.features.auth.services.CurrentAccountService;
import vn.futurix.gold.features.employee.dtos.EmployeeRequest;
import vn.futurix.gold.features.employee.dtos.EmployeeResponse;
import vn.futurix.gold.features.employee.dtos.ProfileRequest;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Nhân viên: tài khoản đăng nhập (auth.accounts) kèm hồ sơ (auth.account_profiles).
 * Không cho tự khóa, tự vô hiệu hay tự xóa tài khoản đang đăng nhập.
 */
@Service
@RequiredArgsConstructor
public class EmployeeService {

    private static final int MIN_PASSWORD = 6;

    private final AccountRepository accountRepository;
    private final AccountProfileRepository profileRepository;
    private final CurrentAccountService currentAccountService;
    private final PasswordEncoder passwordEncoder;

    @Transactional(readOnly = true)
    public List<EmployeeResponse> list() {
        Long me = currentAccountService.currentAccountId();
        List<Account> accounts = accountRepository.listActive();
        Map<Long, AccountProfile> profiles = profileRepository
                .findAllById(accounts.stream().map(Account::getId).toList()).stream()
                .collect(Collectors.toMap(AccountProfile::getId, Function.identity()));
        return accounts.stream().map(a -> EmployeeResponse.of(a, profiles.get(a.getId()), me)).toList();
    }

    @Transactional(readOnly = true)
    public EmployeeResponse get(UUID id) {
        Account a = find(id);
        return EmployeeResponse.of(a, profileRepository.findById(a.getId()).orElse(null),
                currentAccountService.currentAccountId());
    }

    @Transactional
    public EmployeeResponse create(EmployeeRequest r) {
        Long me = currentAccountService.currentAccountId();
        String username = Texts.blankToNull(r.username());
        if (username == null) {
            throw ApiException.unprocessable("Chưa nhập tên đăng nhập");
        }
        if (accountRepository.findByUsername(username).isPresent()) {
            throw ApiException.conflict("Tên đăng nhập '" + username + "' đã có");
        }
        checkPassword(r.password());
        Account actor = accountRepository.getReferenceById(me);
        OffsetDateTime now = OffsetDateTime.now();
        Account a = new Account();
        a.setUsername(username);
        a.setPassword(passwordEncoder.encode(r.password()));
        a.setStatus(r.status());
        a.setCreatedAt(now);
        a.setUpdatedAt(now);
        a.setCreatedBy(actor);
        a.setUpdatedBy(actor);
        a = accountRepository.saveAndFlush(a);

        AccountProfile p = new AccountProfile();
        p.setId(a.getId());
        p.setCreatedAt(now);
        apply(p, r.profile(), now);
        profileRepository.save(p);
        return EmployeeResponse.of(a, p, me);
    }

    @Transactional
    public EmployeeResponse update(UUID id, EmployeeRequest r) {
        Long me = currentAccountService.currentAccountId();
        Account a = find(id);
        if (a.getId().equals(me) && r.status() != AccountStatus.ACTIVE) {
            throw ApiException.unprocessable("Không thể khóa tài khoản đang đăng nhập");
        }
        OffsetDateTime now = OffsetDateTime.now();
        a.setStatus(r.status());
        a.setUpdatedAt(now);
        a.setUpdatedBy(accountRepository.getReferenceById(me));
        AccountProfile p = profileOf(a.getId(), now);
        apply(p, r.profile(), now);
        profileRepository.save(p);
        return EmployeeResponse.of(a, p, me);
    }

    @Transactional
    public void resetPassword(UUID id, String password) {
        Long me = currentAccountService.currentAccountId();
        Account a = find(id);
        checkPassword(password);
        a.setPassword(passwordEncoder.encode(password));
        a.setUpdatedAt(OffsetDateTime.now());
        a.setUpdatedBy(accountRepository.getReferenceById(me));
    }

    /** Hồ sơ của người đang đăng nhập. */
    @Transactional(readOnly = true)
    public EmployeeResponse myProfile() {
        Long me = currentAccountService.currentAccountId();
        Account a = accountRepository.getReferenceById(me);
        return EmployeeResponse.of(a, profileRepository.findById(me).orElse(null), me);
    }

    /** Tự sửa hồ sơ: chỉ thông tin cá nhân, không đổi tên đăng nhập / trạng thái. */
    @Transactional
    public EmployeeResponse updateMyProfile(ProfileRequest r) {
        Long me = currentAccountService.currentAccountId();
        Account a = accountRepository.getReferenceById(me);
        OffsetDateTime now = OffsetDateTime.now();
        a.setUpdatedAt(now);
        a.setUpdatedBy(a);
        AccountProfile p = profileOf(me, now);
        apply(p, r, now);
        profileRepository.save(p);
        return EmployeeResponse.of(a, p, me);
    }

    /** Tự đổi mật khẩu: phải đúng mật khẩu hiện tại, mật khẩu mới khác mật khẩu cũ. */
    @Transactional
    public void changeMyPassword(String currentPassword, String newPassword) {
        Long me = currentAccountService.currentAccountId();
        checkPassword(newPassword);
        if (newPassword.equals(currentPassword)) {
            throw ApiException.unprocessable("Mật khẩu mới phải khác mật khẩu hiện tại");
        }
        // bcrypt tốn CPU: chỉ so mật khẩu hiện tại sau khi các kiểm tra rẻ đã qua.
        Account a = accountRepository.getReferenceById(me);
        if (currentPassword == null || !passwordEncoder.matches(currentPassword, a.getPassword())) {
            throw ApiException.unprocessable("Mật khẩu hiện tại không đúng");
        }
        a.setPassword(passwordEncoder.encode(newPassword));
        a.setUpdatedAt(OffsetDateTime.now());
        a.setUpdatedBy(a);
    }

    @Transactional
    public void delete(UUID id) {
        Long me = currentAccountService.currentAccountId();
        Account a = find(id);
        if (a.getId().equals(me)) {
            throw ApiException.unprocessable("Không thể xóa tài khoản đang đăng nhập");
        }
        Account actor = accountRepository.getReferenceById(me);
        OffsetDateTime now = OffsetDateTime.now();
        a.setDeletedAt(now);
        a.setDeletedBy(actor);
        a.setUpdatedAt(now);
        a.setUpdatedBy(actor);
    }

    private Account find(UUID id) {
        return accountRepository.findByUuidAndDeletedAtIsNull(id)
                .orElseThrow(() -> ApiException.notFound("Không tìm thấy nhân viên"));
    }

    private static void checkPassword(String password) {
        if (password == null || password.length() < MIN_PASSWORD) {
            throw ApiException.unprocessable("Mật khẩu phải có ít nhất " + MIN_PASSWORD + " ký tự");
        }
    }

    /** Hồ sơ của tài khoản; chưa có thì tạo mới (chưa lưu). */
    private AccountProfile profileOf(Long accountId, OffsetDateTime now) {
        return profileRepository.findById(accountId).orElseGet(() -> {
            AccountProfile created = new AccountProfile();
            created.setId(accountId);
            created.setCreatedAt(now);
            return created;
        });
    }

    private static void apply(AccountProfile p, ProfileRequest r, OffsetDateTime now) {
        p.setFullName(r.fullName().trim());
        p.setPhone(Texts.blankToNull(r.phone()));
        p.setEmail(Texts.blankToNull(r.email()));
        p.setGender(r.gender());
        p.setBirthDate(r.birthDate());
        p.setAddress(Texts.blankToNull(r.address()));
        p.setUpdatedAt(now);
    }
}
