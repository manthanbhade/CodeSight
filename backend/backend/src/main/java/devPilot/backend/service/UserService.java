package devPilot.backend.service;

import devPilot.backend.entity.User;
import devPilot.backend.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.encrypt.TextEncryptor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;

import java.util.Map;
import java.util.UUID;
import java.util.Set;
import java.util.Arrays;

@Service
@RequiredArgsConstructor
public class UserService {

    public final UserRepository userRepository;
    public final TextEncryptor tokenEncryptor;

    private static final Set<String> ALLOWED_SCOPES =
            Set.of("read:user", "user:email");

    @Transactional(readOnly = true)
    public User requiredById(UUID id) {
        return userRepository.findById(id)
                .orElseThrow(() ->
                        new IllegalArgumentException("User not found"));
    }

    public String decryptAccessToken(User user) {

        validateScopes(user.getTokenScopes());

        return tokenEncryptor.decrypt(user.getAccessToken());
    }

    private void validateScopes(String scopes) {

        if (scopes == null || scopes.isBlank()
                || Arrays.stream(scopes.split(","))
                .map(String::trim)
                .anyMatch(scope -> !ALLOWED_SCOPES.contains(scope))) {

            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Revoke GitHub authorization and sign in again."
            );
        }
    }

    private static Long toLong(Object value) {
        if (value == null) return null;
        if (value instanceof Number number)
            return number.longValue();

        return Long.parseLong(value.toString());
    }

    @Transactional
    public User upsertFromGitHub(
            Map<String, Object> attributes,
            String accessToken,
            String scopes) {

        validateScopes(scopes);

        Long githubId = toLong(attributes.get("id"));

        String login = String.valueOf(attributes.get("login"));

        String name = attributes.get("name") != null
                ? String.valueOf(attributes.get("name"))
                : login;

        String avatarUrl = attributes.get("avatar_url") != null
                ? String.valueOf(attributes.get("avatar_url"))
                : null;

        String encryptedToken =
                tokenEncryptor.encrypt(accessToken);

        User user = userRepository.findByGithubId(githubId)
                .orElseGet(User::new);

        user.setGithubId(githubId);
        user.setGithubUsername(login);
        user.setDisplayName(name);
        user.setAvatarUrl(avatarUrl);
        user.setAccessToken(encryptedToken);
        user.setTokenScopes(scopes);

        return userRepository.save(user);
    }
}