package br.com.chfb.imoveis.coreapi.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.EnumSet;
import java.util.Optional;
import java.util.Set;

import org.junit.jupiter.api.Test;
import org.springframework.security.crypto.password.PasswordEncoder;

import br.com.chfb.imoveis.coreapi.dto.ContaDtos.UsuarioAdminForm;
import br.com.chfb.imoveis.coreapi.entity.EventoConta;
import br.com.chfb.imoveis.coreapi.entity.Usuario;
import br.com.chfb.imoveis.coreapi.repository.UsuarioRepository;
import br.com.chfb.imoveis.sharedkernel.exception.BusinessException;
import br.com.chfb.imoveis.sharedkernel.security.AuthUser;
import br.com.chfb.imoveis.sharedkernel.security.Perfil;
import br.com.chfb.imoveis.sharedkernel.security.Permissao;

/** Gestão de pessoas com permissões: senha, desativação, último ADMINISTRADOR e histórico. */
class UsuarioServicePermissoesTest {

    private final UsuarioRepository usuarios = mock(UsuarioRepository.class);
    private final AuditoriaUsuarioService auditoria = mock(AuditoriaUsuarioService.class);
    private final PasswordEncoder encoder = mock(PasswordEncoder.class);
    private final UsuarioService service = new UsuarioService(usuarios, encoder, auditoria);
    private final AuthUser eu = new AuthUser(1L, "Eu", "eu@ex.com", Perfil.ADMIN, AuthUser.VIA_SESSION);
    private static final Set<Permissao> MASTER = Permissao.efetivas(Set.of(Permissao.ADMINISTRADOR));

    @Test
    void editarClienteSemPermissaoDeSenhaNaoTrocaASenha() {
        Usuario cliente = cliente(5L);
        Set<Permissao> ator = EnumSet.of(Permissao.CLIENTES_UPDATE);
        BusinessException e = assertThrows(BusinessException.class,
                () -> service.atualizarPeloAdmin(5L, form(cliente, Set.of(Perfil.CLIENTE), true, "novaSenha123"), eu, ator));
        assertEquals(403, e.getStatus());
        verify(encoder, never()).encode(any());
    }

    @Test
    void soComPermissaoDeSenhaTrocaASenhaSemEditarOsDados() {
        Usuario cliente = cliente(5L);
        when(encoder.encode("novaSenha123")).thenReturn("hash");
        Set<Permissao> ator = EnumSet.of(Permissao.CLIENTES_LIST, Permissao.CLIENTES_PASS);
        service.atualizarPeloAdmin(5L, form(cliente, Set.of(Perfil.CLIENTE), true, "novaSenha123"), eu, ator);
        assertEquals("hash", cliente.getSenhaHash());
        // mas mudar o nome junto exige CLIENTES_UPDATE
        UsuarioAdminForm outroNome = new UsuarioAdminForm("Outro nome", cliente.getEmail(), null, null, Set.of(Perfil.CLIENTE),
                true, "novaSenha123", null, null, null);
        assertThrows(BusinessException.class, () -> service.atualizarPeloAdmin(5L, outroNome, eu, ator));
    }

    @Test
    void desativarExigePermissaoDeDesativar() {
        cliente(5L);
        assertThrows(BusinessException.class,
                () -> service.excluir(5L, eu, EnumSet.of(Permissao.CLIENTES_UPDATE)));
    }

    @Test
    void naoPromoveClienteAAdministradorSemPermissaoSobreAdministradores() {
        Usuario cliente = cliente(5L);
        Set<Permissao> ator = EnumSet.of(Permissao.CLIENTES_UPDATE);
        assertThrows(BusinessException.class,
                () -> service.atualizarPeloAdmin(5L, form(cliente, Set.of(Perfil.ADMIN), true, null), eu, ator));
    }

    @Test
    void ultimoAdministradorNaoPerdeAcessoTotal() {
        Usuario outro = AcessoUsuariosTest.admin(2L, EnumSet.of(Permissao.ADMINISTRADOR));
        when(usuarios.findById(2L)).thenReturn(Optional.of(outro));
        when(usuarios.contarAtivosComPermissao(Perfil.ADMIN, Permissao.ADMINISTRADOR)).thenReturn(1L);
        BusinessException e = assertThrows(BusinessException.class,
                () -> service.atualizarPermissoes(2L, Set.of(Permissao.CLIENTES_LIST), eu, MASTER));
        assertEquals(422, e.getStatus());
        assertThrows(BusinessException.class, () -> service.excluir(2L, eu, MASTER));
    }

    @Test
    void trocaDePermissoesFicaNoHistorico() {
        Usuario outro = AcessoUsuariosTest.admin(2L, EnumSet.of(Permissao.CLIENTES_LIST));
        when(usuarios.findById(2L)).thenReturn(Optional.of(outro));
        service.atualizarPermissoes(2L, Set.of(Permissao.CLIENTES_LIST, Permissao.ANUNCIOS_LIST), eu, MASTER);
        assertEquals(EnumSet.of(Permissao.CLIENTES_LIST, Permissao.ANUNCIOS_LIST), outro.getPermissoes());
        verify(auditoria).registrar(eq(outro), eq(eu), eq(EventoConta.PERMISSOES), eq("Permissões: 1 concedida"),
                argThat(d -> d.adicionadas().equals(java.util.List.of("ANUNCIOS_LIST")) && d.removidas().isEmpty()));
    }

    @Test
    void edicaoPeloAdminRegistraOsCamposAlteradosESenhaESituacao() {
        Usuario cliente = cliente(5L);
        when(encoder.encode("novaSenha123")).thenReturn("hash");
        UsuarioAdminForm f = new UsuarioAdminForm("Novo Nome", cliente.getEmail(), "61999990000", null,
                Set.of(Perfil.CLIENTE), false, "novaSenha123", null, null, null);
        service.atualizarPeloAdmin(5L, f, eu, MASTER);
        verify(auditoria).registrar(eq(cliente), eq(eu), eq(EventoConta.EDICAO), eq("Alterou Nome e Telefone"),
                argThat(d -> d.alteracoes().size() == 2 && d.alteracoes().get(0).antes().equals("Cliente")
                        && d.alteracoes().get(0).depois().equals("Novo Nome")));
        verify(auditoria).registrar(eq(cliente), eq(eu), eq(EventoConta.SENHA_REDEFINIDA), anyString(), isNull());
        verify(auditoria).registrar(eq(cliente), eq(eu), eq(EventoConta.DESATIVACAO), anyString(), isNull());
    }

    @Test
    void salvarSemMudarNadaNaoRegistraEdicao() {
        Usuario cliente = cliente(5L);
        service.atualizarPeloAdmin(5L, form(cliente, Set.of(Perfil.CLIENTE), true, null), eu, MASTER);
        verify(auditoria, never()).registrar(any(), any(), any(), any(), any());
    }

    @Test
    void desativarRegistraNoHistoricoSoUmaVez() {
        Usuario cliente = cliente(5L);
        service.excluir(5L, eu, MASTER);
        service.excluir(5L, eu, MASTER);
        verify(auditoria).registrar(eq(cliente), eq(eu), eq(EventoConta.DESATIVACAO), anyString(), isNull());
    }

    private Usuario cliente(Long id) {
        Usuario u = new Usuario();
        u.setId(id);
        u.setNome("Cliente");
        u.setEmail("cliente@ex.com");
        u.setAtivo(true);
        u.setPapeis(EnumSet.of(Perfil.CLIENTE));
        when(usuarios.findById(id)).thenReturn(Optional.of(u));
        when(usuarios.findByEmailIgnoreCase(any())).thenReturn(Optional.empty());
        return u;
    }

    private static UsuarioAdminForm form(Usuario u, Set<Perfil> papeis, boolean ativo, String senha) {
        return new UsuarioAdminForm(u.getNome(), u.getEmail(), null, null, papeis, ativo, senha, null, null, null);
    }
}
