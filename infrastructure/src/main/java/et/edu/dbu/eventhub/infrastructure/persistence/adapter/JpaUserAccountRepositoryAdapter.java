package et.edu.dbu.eventhub.infrastructure.persistence.adapter;

import et.edu.dbu.eventhub.domain.model.UserAccount;
import et.edu.dbu.eventhub.domain.repository.UserAccountRepository;
import et.edu.dbu.eventhub.infrastructure.persistence.jpa.SpringDataUserAccountRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public class JpaUserAccountRepositoryAdapter implements UserAccountRepository {

    private final SpringDataUserAccountRepository jpaRepository;

    public JpaUserAccountRepositoryAdapter(SpringDataUserAccountRepository jpaRepository) {
        this.jpaRepository = jpaRepository;
    }

    @Override
    public List<UserAccount> findAll() {
        return jpaRepository.findAll();
    }

    @Override
    public Optional<UserAccount> findById(String id) {
        return jpaRepository.findById(id);
    }

    @Override
    public UserAccount save(UserAccount userAccount) {
        return jpaRepository.save(userAccount);
    }

    @Override
    public Optional<UserAccount> findByEmailIgnoreCase(String email) {
        return jpaRepository.findByEmailIgnoreCase(email);
    }

    @Override
    public Optional<UserAccount> findByUsernameIgnoreCase(String username) {
        return jpaRepository.findByUsernameIgnoreCase(username);
    }
}
