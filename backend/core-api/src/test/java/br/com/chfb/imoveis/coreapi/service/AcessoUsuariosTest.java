package br.com.chfb.imoveis.coreapi.service;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import java.util.EnumSet;
import java.util.Set;

import org.junit.jupiter.api.Test;

import br.com.chfb.imoveis.coreapi.dto.TipoConta;
import br.com.chfb.imoveis.coreapi.entity.Usuario;
import br.com.chfb.imoveis.coreapi.service.AcessoUsuarios.Acao;
import br.com.chfb.imoveis.sharedkernel.exception.BusinessException;
import br.com.chfb.imoveis.sharedkernel.security.Perfil;
import br.com.chfb.imoveis.sharedkernel.security.Permissao;

/** Travas para ninguém ganhar mais acesso do que tem ao gerir pessoas e permissões. */
class AcessoUsuariosTest {

    private static final Set<Permissao> MASTER = Permissao.efetivas(Set.of(Permissao.ADMINISTRADOR));

    @Test
    void ninguemAlteraAsPropriasPermissoesNemOAdministrador() {
        Usuario eu = admin(1L, EnumSet.of(Permissao.ADMINISTRADOR));
        BusinessException e = assertThrows(BusinessException.class,
                () -> AcessoUsuarios.conferirTroca(MASTER, 1L, eu, Set.of(Permissao.CLIENTES_LIST)));
        assertEquals(403, e.getStatus());
    }

    @Test
    void semAdminsPermissionsNaoAlteraPermissoes() {
        Usuario alvo = admin(2L, EnumSet.noneOf(Permissao.class));
        Set<Permissao> ator = EnumSet.of(Permissao.ADMINS_UPDATE, Permissao.CLIENTES_LIST);
        assertThrows(BusinessException.class,
                () -> AcessoUsuarios.conferirTroca(ator, 1L, alvo, Set.of(Permissao.CLIENTES_LIST)));
    }

    @Test
    void soConcedeOQueTem() {
        Usuario alvo = admin(2L, EnumSet.noneOf(Permissao.class));
        Set<Permissao> ator = EnumSet.of(Permissao.ADMINS_PERMISSIONS, Permissao.CLIENTES_LIST);
        assertThrows(BusinessException.class,
                () -> AcessoUsuarios.conferirTroca(ator, 1L, alvo, Set.of(Permissao.ANUNCIOS_LIST)));
        AcessoUsuarios.Diferenca d = AcessoUsuarios.conferirTroca(ator, 1L, alvo, Set.of(Permissao.CLIENTES_LIST));
        assertEquals(Set.of(Permissao.CLIENTES_LIST), d.entram());
    }

    @Test
    void soQuemEhAdministradorConcedeAcessoTotal() {
        Usuario alvo = admin(2L, EnumSet.noneOf(Permissao.class));
        Set<Permissao> quaseTudo = EnumSet.allOf(Permissao.class);
        quaseTudo.remove(Permissao.ADMINISTRADOR);
        assertThrows(BusinessException.class,
                () -> AcessoUsuarios.conferirTroca(quaseTudo, 1L, alvo, Set.of(Permissao.ADMINISTRADOR)));
        assertDoesNotThrow(() -> AcessoUsuarios.conferirTroca(MASTER, 1L, alvo, Set.of(Permissao.ADMINISTRADOR)));
    }

    @Test
    void naoMexeEmAdministradorComMaisAcesso() {
        // trocar a senha de quem tem mais acesso e entrar como ele seria uma escalada de privilégio
        Usuario chefe = admin(2L, EnumSet.of(Permissao.ADMINISTRADOR));
        Set<Permissao> suporte = EnumSet.of(Permissao.ADMINS_UPDATE, Permissao.ADMINS_PASS, Permissao.ADMINS_PERMISSIONS);
        assertThrows(BusinessException.class, () -> AcessoUsuarios.exigirSobre(suporte, chefe));
        // nem retirar dele uma permissão que o ator tem
        assertThrows(BusinessException.class,
                () -> AcessoUsuarios.conferirTroca(suporte, 1L, chefe, Set.of()));
    }

    @Test
    void permissaoDependeDoTipoDaConta() {
        Set<Permissao> ator = EnumSet.of(Permissao.CLIENTES_UPDATE);
        assertDoesNotThrow(() -> AcessoUsuarios.exigir(ator, TipoConta.CLIENTE, Acao.UPDATE));
        assertThrows(BusinessException.class, () -> AcessoUsuarios.exigir(ator, TipoConta.ANUNCIANTE, Acao.UPDATE));
        assertThrows(BusinessException.class, () -> AcessoUsuarios.exigir(ator, TipoConta.ADMIN, Acao.UPDATE));
    }

    @Test
    void acessoTotalGravaSoAMaster() {
        Usuario alvo = admin(2L, EnumSet.noneOf(Permissao.class));
        AcessoUsuarios.Diferenca d = AcessoUsuarios.conferirTroca(MASTER, 1L, alvo,
                Set.of(Permissao.ADMINISTRADOR, Permissao.CLIENTES_LIST));
        assertEquals(Set.of(Permissao.ADMINISTRADOR), d.resultado());
    }

    @Test
    void contaQueNaoEhAdminNaoTemPermissoes() {
        Usuario cliente = new Usuario();
        cliente.setId(3L);
        cliente.setPapeis(EnumSet.of(Perfil.CLIENTE));
        assertThrows(BusinessException.class,
                () -> AcessoUsuarios.conferirTroca(MASTER, 1L, cliente, Set.of(Permissao.CLIENTES_LIST)));
        cliente.setPermissoes(EnumSet.of(Permissao.ADMINISTRADOR));
        assertEquals(Set.of(), cliente.permissoesEfetivas(), "permissão gravada em conta que não é admin não vale");
    }

    static Usuario admin(Long id, EnumSet<Permissao> permissoes) {
        Usuario u = new Usuario();
        u.setId(id);
        u.setAtivo(true);
        u.setPapeis(EnumSet.of(Perfil.ADMIN, Perfil.CLIENTE));
        u.setPermissoes(permissoes);
        return u;
    }
}
