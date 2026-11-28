package devPilot.backend.security;

import devPilot.backend.entity.User;
import devPilot.backend.service.UserService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.oauth2.client.userinfo.DefaultOAuth2UserService;
import org.springframework.security.oauth2.client.userinfo.OAuth2UserRequest;
import org.springframework.security.oauth2.client.userinfo.OAuth2UserService;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.security.oauth2.core.OAuth2Error;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.stereotype.Service;

import java.util.Set;

@Service
@RequiredArgsConstructor
public class GithubOAuth2UserService implements OAuth2UserService<OAuth2UserRequest, OAuth2User> {

    private final UserService userService;

    private final DefaultOAuth2UserService delegate =
            new DefaultOAuth2UserService();

    private static final Set<String> ALLOWED_SCOPES =
            Set.of("read:user", "user:email");

    @Override
    public OAuth2User loadUser(OAuth2UserRequest userRequest)
            throws OAuth2AuthenticationException {

        Set<String> grantedScopes =
                userRequest.getAccessToken().getScopes();

        if (grantedScopes == null
                || grantedScopes.isEmpty()
                || !ALLOWED_SCOPES.containsAll(grantedScopes)) {

            throw new OAuth2AuthenticationException(
                    new OAuth2Error("invalid_github_scope"),
                    "Revoke existing GitHub authorization and sign in again."
            );
        }

        OAuth2User githubUser = delegate.loadUser(userRequest);

        String accessToken =
                userRequest.getAccessToken().getTokenValue();

        String scopes = String.join(",", grantedScopes);

        User user = userService.upsertFromGitHub(
                githubUser.getAttributes(),
                accessToken,
                scopes
        );

        return new AppUserPrincipal(
                user,
                githubUser.getAttributes()
        );
    }
}