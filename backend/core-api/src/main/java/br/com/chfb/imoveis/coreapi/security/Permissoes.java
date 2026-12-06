package br.com.chfb.imoveis.coreapi.security;

import java.util.ArrayList;
import java.util.Collection;
import java.util.EnumSet;
import java.util.List;
import java.util.Set;

import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;

import br.com.chfb.imoveis.sharedkernel.security.AuthUser;
import br.com.chfb.imoveis.sharedkernel.security.Perfil;
import br.com.chfb.imoveis.sharedkernel.security.Permissao;

/**
 * Permissões do administrador como autoridades do Spring Security. São recarregadas do banco a cada requisição
 * ({@link ContaAtivaFilter} na sessão, {@link ApiTokenAuthenticationFilter} no token), então tirar uma permissão vale na
 * hora, sem precisar entrar de novo.
 */
public final class Permissoes {

    private Permissoes() {
    }

    /** Perfil da sessão (ROLE_*) e, se for ADMIN, as permissões efetivas. */
    public static Authentication autenticacao(AuthUser usuario, Collection<Permissao> efetivas) {
        List<GrantedAuthority> autoridades = new ArrayList<>();
        autoridades.add(new SimpleGrantedAuthority(usuario.perfil().authority()));
        if (usuario.perfil() == Perfil.ADMIN && efetivas != null) {
            efetivas.forEach(p -> autoridades.add(new SimpleGrantedAuthority(p.authority())));
        }
        return UsernamePasswordAuthenticationToken.authenticated(usuario, null, autoridades);
    }

    /** Token da API: perfil do token e os escopos que ele vale agora (qualquer perfil). */
    public static Authentication autenticacaoToken(AuthUser usuario, Collection<Permissao> escopos) {
        List<GrantedAuthority> autoridades = new ArrayList<>();
        autoridades.add(new SimpleGrantedAuthority(usuario.perfil().authority()));
        if (escopos != null) {
            escopos.forEach(p -> autoridades.add(new SimpleGrantedAuthority(p.authority())));
        }
        return UsernamePasswordAuthenticationToken.authenticated(usuario, null, autoridades);
    }

    /** Permissões efetivas de quem faz a requisição atual (vazio fora da área admin). */
    public static Set<Permissao> doAtual() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        EnumSet<Permissao> r = EnumSet.noneOf(Permissao.class);
        if (auth == null) {
            return r;
        }
        for (GrantedAuthority a : auth.getAuthorities()) {
            try {
                r.add(Permissao.valueOf(a.getAuthority()));
            } catch (IllegalArgumentException e) {
                // ROLE_* e outras autoridades
            }
        }
        return r;
    }
}
