package br.com.chfb.imoveis.coreapi.security;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.ArrayList;
import java.util.List;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.method.HandlerMethod;

import br.com.chfb.imoveis.sharedkernel.exception.BusinessException;
import br.com.chfb.imoveis.sharedkernel.security.AuthUser;
import br.com.chfb.imoveis.sharedkernel.security.HasPermission;
import br.com.chfb.imoveis.sharedkernel.security.Perfil;
import br.com.chfb.imoveis.sharedkernel.security.Permissao;

/** @HasPermission: classe e método se somam, ADMINISTRADOR vale sempre e rota de admin sem anotação fica fechada. */
class PermissaoInterceptorTest {

    private final PermissaoInterceptor interceptor = new PermissaoInterceptor();

    @HasPermission({ Permissao.CLIENTES_LIST })
    static class ComClasse {
        public void listar() {
        }

        @HasPermission({ Permissao.CLIENTES_DELETE })
        public void excluir() {
        }
    }

    static class SemClasse {
        public void semAnotacao() {
        }

        @HasPermission({})
        public void qualquerAdmin() {
        }

        @HasPermission({ Permissao.AVISOS_CREATE, Permissao.AVISOS_UPDATE })
        public void umaDasDuas() {
        }
    }

    @AfterEach
    void limpar() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void anotacaoDaClasseValeParaOsMetodos() throws Exception {
        assertTrue(passa("/app/admin/x", ComClasse.class, "listar", Permissao.CLIENTES_LIST));
        nega("/app/admin/x", ComClasse.class, "listar", Permissao.CLIENTES_DELETE);
    }

    @Test
    void classeEMetodoSeSomam() throws Exception {
        nega("/app/admin/x", ComClasse.class, "excluir", Permissao.CLIENTES_DELETE);
        nega("/app/admin/x", ComClasse.class, "excluir", Permissao.CLIENTES_LIST);
        assertTrue(passa("/app/admin/x", ComClasse.class, "excluir", Permissao.CLIENTES_LIST, Permissao.CLIENTES_DELETE));
    }

    @Test
    void bastaUmaDasPermissoesDaLista() throws Exception {
        assertTrue(passa("/app/admin/x", SemClasse.class, "umaDasDuas", Permissao.AVISOS_UPDATE));
        nega("/app/admin/x", SemClasse.class, "umaDasDuas", Permissao.AVISOS_LIST);
    }

    @Test
    void administradorValeSempre() throws Exception {
        assertTrue(passa("/app/admin/x", ComClasse.class, "excluir", Permissao.ADMINISTRADOR));
        assertTrue(passa("/app/admin/x", SemClasse.class, "semAnotacao", Permissao.ADMINISTRADOR));
    }

    @Test
    void naApiValeOEscopoDoTokenEmQualquerPerfil() throws Exception {
        assertTrue(comToken("/api/v1/corretor/imoveis", Perfil.CORRETOR, ComClasse.class, "listar", Permissao.CLIENTES_LIST));
        negaToken("/api/v1/corretor/imoveis", Perfil.CORRETOR, ComClasse.class, "excluir", Permissao.CLIENTES_LIST);
        negaToken("/api/v1/imoveis", Perfil.CORRETOR, SemClasse.class, "umaDasDuas");
        assertTrue(comToken("/api/v1/admin/imoveis", Perfil.ADMIN, SemClasse.class, "umaDasDuas", Permissao.AVISOS_CREATE));
    }

    @Test
    void tokenNaoTemAtalhoDeAdministradorERotaSemAnotacaoNaoAceitaToken() {
        // mesmo que chegasse ADMINISTRADOR, com token só valem as permissões listadas na rota
        negaToken("/api/v1/admin/x", Perfil.ADMIN, ComClasse.class, "listar", Permissao.ADMINISTRADOR);
        negaToken("/api/v1/admin/x", Perfil.ADMIN, SemClasse.class, "semAnotacao", Permissao.CLIENTES_LIST);
    }

    @Test
    void rotaDeAdminSemAnotacaoFicaFechada() throws Exception {
        nega("/app/admin/x", SemClasse.class, "semAnotacao", Permissao.CLIENTES_LIST);
        assertTrue(passa("/app/admin/x", SemClasse.class, "qualquerAdmin"));
    }

    @Test
    void foraDaAdministracaoNaoConfere() throws Exception {
        // o mesmo método pode atender /app/corretor, que segue só o perfil
        assertTrue(passa("/app/corretor/imoveis", ComClasse.class, "excluir"));
        assertTrue(passa("/app/public/configuracao", SemClasse.class, "semAnotacao"));
    }

    private boolean passa(String uri, Class<?> tipo, String metodo, Permissao... minhas) throws Exception {
        AuthUser u = new AuthUser(1L, "Adm", "adm@ex.com", Perfil.ADMIN, AuthUser.VIA_SESSION);
        SecurityContextHolder.getContext().setAuthentication(Permissoes.autenticacao(u,
                Permissao.efetivas(new ArrayList<>(List.of(minhas)))));
        HandlerMethod h = new HandlerMethod(tipo.getDeclaredConstructor().newInstance(), tipo.getMethod(metodo));
        return interceptor.preHandle(new MockHttpServletRequest("GET", uri), new MockHttpServletResponse(), h);
    }

    private boolean comToken(String uri, Perfil perfil, Class<?> tipo, String metodo, Permissao... escopos) throws Exception {
        AuthUser u = new AuthUser(1L, "Dono", "dono@ex.com", perfil, AuthUser.VIA_TOKEN);
        SecurityContextHolder.getContext().setAuthentication(Permissoes.autenticacaoToken(u, List.of(escopos)));
        HandlerMethod h = new HandlerMethod(tipo.getDeclaredConstructor().newInstance(), tipo.getMethod(metodo));
        return interceptor.preHandle(new MockHttpServletRequest("GET", uri), new MockHttpServletResponse(), h);
    }

    private void negaToken(String uri, Perfil perfil, Class<?> tipo, String metodo, Permissao... escopos) {
        BusinessException e = assertThrows(BusinessException.class, () -> comToken(uri, perfil, tipo, metodo, escopos));
        assertEquals(403, e.getStatus());
    }

    private void nega(String uri, Class<?> tipo, String metodo, Permissao... minhas) {
        BusinessException e = assertThrows(BusinessException.class, () -> passa(uri, tipo, metodo, minhas));
        assertEquals(403, e.getStatus());
    }
}
