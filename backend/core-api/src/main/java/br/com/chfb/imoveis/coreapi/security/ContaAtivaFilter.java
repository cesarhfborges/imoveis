package br.com.chfb.imoveis.coreapi.security;

import java.io.IOException;

import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;

import br.com.chfb.imoveis.coreapi.entity.Usuario;
import br.com.chfb.imoveis.coreapi.repository.UsuarioRepository;
import br.com.chfb.imoveis.sharedkernel.security.AuthUser;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;

/**
 * Derruba na hora a sessão de uma conta que foi desativada ou banida, ou que perdeu o perfil com que entrou (ex.: corretor
 * logado como cliente antes de as contas serem separadas), sem esperar a sessão expirar: a cada requisição autenticada
 * por sessão confere se a conta continua ativa e com acesso ao perfil da sessão. Também carrega as permissões atuais do
 * administrador (ver {@link Permissoes}).
 */
public class ContaAtivaFilter extends OncePerRequestFilter {

    private final UsuarioRepository usuarios;

    public ContaAtivaFilter(UsuarioRepository usuarios) {
        this.usuarios = usuarios;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain)
            throws ServletException, IOException {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.getPrincipal() instanceof AuthUser u && AuthUser.VIA_SESSION.equals(u.via())) {
            Usuario conta = usuarios.findById(u.id()).orElse(null);
            String motivo = null;
            if (conta == null || !conta.isAtivo()) {
                motivo = "Sua conta está desativada.";
            } else if (!conta.perfisPermitidos().contains(u.perfil())) {
                motivo = "Sua conta não tem mais acesso como " + u.perfil().name().toLowerCase() + ". Entre novamente.";
            }
            if (motivo != null) {
                SecurityContextHolder.clearContext();
                HttpSession sessao = req.getSession(false);
                if (sessao != null) {
                    sessao.invalidate();
                }
                JsonErrorWriter.write(req, res, 401, "Unauthorized", motivo);
                return;
            }
            // permissões do administrador lidas agora: alteração vale já nesta requisição (só nesta; não vai à sessão)
            SecurityContext ctx = SecurityContextHolder.createEmptyContext();
            ctx.setAuthentication(Permissoes.autenticacao(u, conta.permissoesEfetivas()));
            SecurityContextHolder.setContext(ctx);
        }
        chain.doFilter(req, res);
    }
}
