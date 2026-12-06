package br.com.chfb.imoveis.coreapi.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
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
import br.com.chfb.imoveis.coreapi.entity.PermissaoHistorico;
import br.com.chfb.imoveis.coreapi.entity.Usuario;
import br.com.chfb.imoveis.coreapi.repository.PermissaoHistoricoRepository;
import br.com.chfb.imoveis.coreapi.repository.UsuarioRepository;
import br.com.chfb.imoveis.sharedkernel.exception.BusinessException;
import br.com.chfb.imoveis.sharedkernel.security.AuthUser;
import br.com.chfb.imoveis.sharedkernel.security.Perfil;
import br.com.chfb.imoveis.sharedkernel.security.Permissao;

/** Gestão de pessoas com permissões: senha, desativação, último ADMINISTRADOR e histórico. */
class UsuarioServicePermissoesTest {

    private final UsuarioRepository usuarios = mock(UsuarioRepository.class);
    private final PermissaoHistoricoRepository historico = mock(PermissaoHistoricoRepository.class);
    private final PasswordEncoder encoder = mock(PasswordEncoder.class);
    private final UsuarioService service = new UsuarioService(usuarios, encoder, historico);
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
        verify(historico).save(any(PermissaoHistorico.class));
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
