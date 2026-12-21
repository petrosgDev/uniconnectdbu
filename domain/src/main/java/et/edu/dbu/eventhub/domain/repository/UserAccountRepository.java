package et.edu.dbu.eventhub.domain.repository;

import et.edu.dbu.eventhub.domain.model.UserAccount;

import java.util.List;
import java.util.Optional;

public interface UserAccountRepository {
    List<UserAccount> findAll();
    Optional<UserAccount> findById(String id);
    UserAccount save(UserAccount userAccount);
    Optional<UserAccount> findByEmailIgnoreCase(String email);
    Optional<UserAccount> findByUsernameIgnoreCase(String username);
}
