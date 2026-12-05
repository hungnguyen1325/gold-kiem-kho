package vn.futurix.gold.features.auth.repositories;

import org.springframework.data.jpa.repository.JpaRepository;
import vn.futurix.gold.features.auth.entities.AccountProfile;

public interface AccountProfileRepository extends JpaRepository<AccountProfile, Long> {
}
