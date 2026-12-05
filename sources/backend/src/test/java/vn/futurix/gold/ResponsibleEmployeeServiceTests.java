package vn.futurix.gold;

import org.junit.jupiter.api.Test;
import vn.futurix.gold.exceptions.ApiException;
import vn.futurix.gold.features.auth.entities.Account;
import vn.futurix.gold.features.auth.enums.AccountStatus;
import vn.futurix.gold.features.auth.repositories.AccountRepository;
import vn.futurix.gold.features.auth.services.AccountNameService;
import vn.futurix.gold.features.auth.services.ResponsibleEmployeeService;
import java.util.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class ResponsibleEmployeeServiceTests {
    private final AccountRepository accounts = mock(AccountRepository.class);
    private final AccountNameService names = mock(AccountNameService.class);
    private final ResponsibleEmployeeService service = new ResponsibleEmployeeService(accounts, names);

    @Test void requiresEmployee() {
        assertThrows(ApiException.class, () -> service.requireName(null));
        verifyNoInteractions(accounts);
    }
    @Test void rejectsUnknownEmployee() {
        UUID id = UUID.randomUUID();
        when(accounts.findByUuidAndDeletedAtIsNull(id)).thenReturn(Optional.empty());
        assertThrows(ApiException.class, () -> service.requireName(id));
    }
    @Test void rejectsInactiveEmployee() {
        UUID id = UUID.randomUUID();
        Account account = new Account();
        account.setStatus(AccountStatus.DISABLED);
        when(accounts.findByUuidAndDeletedAtIsNull(id)).thenReturn(Optional.of(account));
        assertThrows(ApiException.class, () -> service.requireName(id));
    }
    @Test void usesVerifiedEmployeeNameInsteadOfClientText() {
        UUID id = UUID.randomUUID();
        Account account = new Account();
        account.setId(42L);
        account.setUsername("nv42");
        account.setStatus(AccountStatus.ACTIVE);
        when(accounts.findByUuidAndDeletedAtIsNull(id)).thenReturn(Optional.of(account));
        when(names.namesOf(List.of(42L))).thenReturn(Map.of(42L, "Nguyễn An"));
        assertEquals("Nguyễn An", service.requireName(id));
    }
}
