package br.com.chfb.imoveis.coreapi.security;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.util.EnumSet;
import java.util.List;
import java.util.Optional;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;

import br.com.chfb.imoveis.coreapi.entity.Usuario;
import br.com.chfb.imoveis.coreapi.repository.UsuarioRepository;
import br.com.chfb.imoveis.sharedkernel.security.AuthUser;
import br.com.chfb.imoveis.sharedkernel.security.Perfil;
import br.com.chfb.imoveis.sharedkernel.security.Permissao;

/** A sessão continua quando a conta está ativa e com o perfil; cai quando foi desativada ou perdeu o perfil. */
class ContaAtivaFilterTest {

    private final UsuarioRepository usuarios = mock(UsuarioRepository.class);
    private final ContaAtivaFilter filtro = new ContaAtivaFilter(usuarios);

    @AfterEach
    void limpar() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void contaAtivaComOPerfilDaSessaoSegueAdiante() throws Exception {
        conta(true, EnumSet.allOf(Perfil.class));
        MockFilterChain chain = filtrar(Perfil.ADMIN);
        assertNotNull(chain.getRequest(), "a requisição deveria seguir pela cadeia");
    }

    @Test
    void corretorLogadoComoClienteCai() throws Exception {
        conta(true, EnumSet.of(Perfil.CLIENTE, Perfil.CORRETOR));
        MockHttpServletResponse res = new MockHttpServletResponse();
        MockFilterChain chain = filtrar(Perfil.CLIENTE, res);
        assertNull(chain.getRequest());
        assertEquals(401, res.getStatus());
    }

    @Test
    void contaDesativadaCai() throws Exception {
        conta(false, EnumSet.of(Perfil.CLIENTE));
        MockHttpServletResponse res = new MockHttpServletResponse();
        MockFilterChain chain = filtrar(Perfil.CLIENTE, res);
        assertNull(chain.getRequest());
        assertEquals(401, res.getStatus());
    }

    @Test
    void sessaoDeAdminRecebeAsPermissoesAtuaisDoBanco() throws Exception {
        Usuario u = conta(true, EnumSet.of(Perfil.ADMIN, Perfil.CLIENTE));
        u.setPermissoes(EnumSet.of(Permissao.CLIENTES_LIST));
        filtrar(Perfil.ADMIN);
        assertEquals(EnumSet.of(Permissao.CLIENTES_LIST), Permissoes.doAtual());
        // tirada a permissão no banco, a próxima requisição já não a tem
        u.setPermissoes(EnumSet.noneOf(Permissao.class));
        filtrar(Perfil.ADMIN);
        assertEquals(EnumSet.noneOf(Permissao.class), Permissoes.doAtual());
    }

    @Test
    void sessaoQueNaoEhAdminNaoRecebePermissoes() throws Exception {
        Usuario u = conta(true, EnumSet.of(Perfil.CORRETOR));
        u.setPermissoes(EnumSet.of(Permissao.ADMINISTRADOR));
        filtrar(Perfil.CORRETOR);
        assertEquals(EnumSet.noneOf(Permissao.class), Permissoes.doAtual());
    }

    private Usuario conta(boolean ativa, EnumSet<Perfil> papeis) {
        Usuario u = new Usuario();
        u.setId(1L);
        u.setAtivo(ativa);
        u.setPapeis(papeis);
        when(usuarios.findById(1L)).thenReturn(Optional.of(u));
        return u;
    }

    private MockFilterChain filtrar(Perfil perfil) throws Exception {
        return filtrar(perfil, new MockHttpServletResponse());
    }

    private MockFilterChain filtrar(Perfil perfil, MockHttpServletResponse res) throws Exception {
        AuthUser auth = new AuthUser(1L, "Fulano", "fulano@ex.com", perfil, AuthUser.VIA_SESSION);
        SecurityContextHolder.getContext().setAuthentication(UsernamePasswordAuthenticationToken.authenticated(auth, null, List.of()));
        MockFilterChain chain = new MockFilterChain();
        filtro.doFilter(new MockHttpServletRequest("GET", "/app/auth/me"), res, chain);
        return chain;
    }
}
