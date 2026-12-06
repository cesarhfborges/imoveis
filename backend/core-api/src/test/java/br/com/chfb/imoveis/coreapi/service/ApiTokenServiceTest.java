package br.com.chfb.imoveis.coreapi.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.EnumSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;

import org.junit.jupiter.api.Test;

import br.com.chfb.imoveis.coreapi.dto.ContaDtos.ApiTokenForm;
import br.com.chfb.imoveis.coreapi.entity.ApiToken;
import br.com.chfb.imoveis.coreapi.entity.EventoConta;
import br.com.chfb.imoveis.coreapi.entity.Usuario;
import br.com.chfb.imoveis.coreapi.repository.ApiTokenRepository;
import br.com.chfb.imoveis.coreapi.repository.UsuarioRepository;
import br.com.chfb.imoveis.sharedkernel.exception.ForbiddenException;
import br.com.chfb.imoveis.sharedkernel.security.AuthUser;
import br.com.chfb.imoveis.sharedkernel.security.EscoposToken;
import br.com.chfb.imoveis.sharedkernel.security.Perfil;
import br.com.chfb.imoveis.sharedkernel.security.Permissao;

/** Tokens com escopos: só se dá o que o dono pode, e o token vale pela interseção com o que o dono pode hoje. */
class ApiTokenServiceTest {

    private final ApiTokenRepository tokens = mock(ApiTokenRepository.class);
    private final UsuarioRepository usuarios = mock(UsuarioRepository.class);
    private final AuditoriaUsuarioService auditoria = mock(AuditoriaUsuarioService.class);
    private final ApiTokenService service = new ApiTokenService(tokens, usuarios, auditoria);

    @Test
    void escoposDisponiveisPorPerfil() {
        // corretor: tudo o que a API expõe (sobre os próprios anúncios)
        assertEquals(EscoposToken.TODOS, EscoposToken.disponiveis(Perfil.CORRETOR, null));
        // administrador: consulta + só a gestão que ele tem no painel
        Set<Permissao> admin = EscoposToken.disponiveis(Perfil.ADMIN, Set.of(Permissao.ANUNCIOS_LIST, Permissao.CLIENTES_LIST));
        assertEquals(EnumSet.of(Permissao.IMOVEIS_CONSULTA, Permissao.IMOVEIS_CONTATO, Permissao.ANUNCIOS_LIST), admin);
        // administrador com acesso total: todos
        assertEquals(EscoposToken.TODOS, EscoposToken.disponiveis(Perfil.ADMIN, Set.of(Permissao.ADMINISTRADOR)));
    }

    @Test
    void corretorCriaTokenSoComOsEscoposEscolhidos() {
        Usuario corretor = corretor(7L);
        when(tokens.save(any())).thenAnswer(i -> i.getArgument(0));
        var criado = service.criar(new ApiTokenForm("Integração", Perfil.CORRETOR, null,
                Set.of(Permissao.ANUNCIOS_LIST, Permissao.CONTATOS_LIST)), auth(corretor, Perfil.CORRETOR));
        assertEquals(EnumSet.of(Permissao.ANUNCIOS_LIST, Permissao.CONTATOS_LIST), criado.info().escopos());
        assertEquals(criado.info().escopos(), criado.info().efetivos());
        verify(auditoria).registrar(eq(corretor), any(), eq(EventoConta.TOKEN_CRIADO), anyString(),
                argThat(d -> d.adicionadas().equals(List.of("ANUNCIOS_LIST", "CONTATOS_LIST"))));
    }

    @Test
    void administradorNaoDaAoTokenOQueNaoTem() {
        Usuario adm = AcessoUsuariosTest.admin(3L, EnumSet.of(Permissao.ANUNCIOS_LIST));
        adm.setNome("Adm");
        adm.setEmail("adm@ex.com");
        when(usuarios.findById(3L)).thenReturn(Optional.of(adm));
        ForbiddenException e = assertThrows(ForbiddenException.class, () -> service.criar(new ApiTokenForm("x", Perfil.ADMIN,
                null, Set.of(Permissao.ANUNCIOS_LIST, Permissao.ANUNCIOS_DELETE)), auth(adm, Perfil.ADMIN)));
        assertTrue(e.getMessage().contains("ANUNCIOS_DELETE"));
        verify(tokens, never()).save(any());
    }

    @Test
    void tokenValePelaIntersecaoComOQueODonoPodeAgora() {
        Usuario adm = AcessoUsuariosTest.admin(3L, EnumSet.of(Permissao.ANUNCIOS_LIST, Permissao.ANUNCIOS_DELETE));
        ApiToken t = token(adm, Perfil.ADMIN, EnumSet.of(Permissao.ANUNCIOS_LIST, Permissao.ANUNCIOS_DELETE));
        when(tokens.findByTokenHash(ApiTokenService.hash("imv_teste"))).thenReturn(Optional.of(t));
        assertEquals(EnumSet.of(Permissao.ANUNCIOS_LIST, Permissao.ANUNCIOS_DELETE),
                service.autenticar("imv_teste").orElseThrow().permissoes());
        // o dono perdeu ANUNCIOS_DELETE no painel: o token perde junto, sem precisar mexer nele
        adm.getPermissoes().remove(Permissao.ANUNCIOS_DELETE);
        assertEquals(EnumSet.of(Permissao.ANUNCIOS_LIST), service.autenticar("imv_teste").orElseThrow().permissoes());
    }

    @Test
    void alterarEscoposRegistraOQueEntrouESaiu() {
        Usuario corretor = corretor(7L);
        ApiToken t = token(corretor, Perfil.CORRETOR, EnumSet.of(Permissao.ANUNCIOS_LIST, Permissao.ANUNCIOS_DELETE));
        t.setId(50L);
        when(tokens.findById(50L)).thenReturn(Optional.of(t));
        service.alterarEscopos(50L, Set.of(Permissao.ANUNCIOS_LIST, Permissao.CONTATOS_LIST), auth(corretor, Perfil.CORRETOR));
        assertEquals(EnumSet.of(Permissao.ANUNCIOS_LIST, Permissao.CONTATOS_LIST), t.getEscopos());
        verify(auditoria).registrar(eq(corretor), any(), eq(EventoConta.TOKEN_ALTERADO), anyString(),
                argThat(d -> d.adicionadas().equals(List.of("CONTATOS_LIST")) && d.removidas().equals(List.of("ANUNCIOS_DELETE"))));
        // token de outra pessoa
        Usuario outro = corretor(8L);
        assertThrows(ForbiddenException.class,
                () -> service.alterarEscopos(50L, Set.of(Permissao.ANUNCIOS_LIST), auth(outro, Perfil.CORRETOR)));
    }

    private Usuario corretor(Long id) {
        Usuario u = new Usuario();
        u.setId(id);
        u.setNome("Corretor " + id);
        u.setEmail("c" + id + "@ex.com");
        u.setAtivo(true);
        u.setPapeis(EnumSet.of(Perfil.CORRETOR));
        when(usuarios.findById(id)).thenReturn(Optional.of(u));
        return u;
    }

    private static ApiToken token(Usuario dono, Perfil perfil, Set<Permissao> escopos) {
        ApiToken t = new ApiToken();
        t.setUsuario(dono);
        t.setNome("t");
        t.setPerfil(perfil);
        t.setPrefixo("imv_teste");
        t.setEscopos(EnumSet.copyOf(escopos));
        return t;
    }

    private static AuthUser auth(Usuario u, Perfil perfil) {
        return new AuthUser(u.getId(), u.getNome(), u.getEmail(), perfil, AuthUser.VIA_SESSION);
    }
}
