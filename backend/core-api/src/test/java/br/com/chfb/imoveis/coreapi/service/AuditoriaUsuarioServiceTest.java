package br.com.chfb.imoveis.coreapi.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.EnumSet;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.Test;

import br.com.chfb.imoveis.coreapi.dto.ContaDtos.Alteracao;
import br.com.chfb.imoveis.coreapi.entity.Usuario;
import br.com.chfb.imoveis.sharedkernel.security.Perfil;

/** Retrato e diferenças usados no histórico da conta. */
class AuditoriaUsuarioServiceTest {

    @Test
    void vazioENuloContamComoIguaisETextoLongoECortado() {
        Usuario u = new Usuario();
        u.setNome("Ana");
        u.setEmail("ana@ex.com");
        u.setPapeis(EnumSet.of(Perfil.CLIENTE));
        u.setCidade("");
        Map<String, String> antes = AuditoriaUsuarioService.retrato(u);
        u.setCidade(null);
        u.setSobre("x".repeat(800));
        u.setPapeis(EnumSet.of(Perfil.CORRETOR));
        List<Alteracao> d = AuditoriaUsuarioService.diferencas(antes, AuditoriaUsuarioService.retrato(u));
        assertEquals(List.of("Tipo de conta", "Sobre"), d.stream().map(Alteracao::campo).toList());
        assertEquals("Cliente", d.get(0).antes());
        assertEquals("Anunciante", d.get(0).depois());
        assertEquals(AuditoriaUsuarioService.LIMITE_VALOR, d.get(1).depois().length());
        assertTrue(d.get(1).depois().endsWith("…"));
    }

    @Test
    void resumoDaEdicao() {
        Alteracao a = new Alteracao("Nome", null, "x");
        Alteracao b = new Alteracao("Telefone", null, "x");
        assertEquals("Alterou Nome", AuditoriaUsuarioService.resumoEdicao(List.of(a)));
        assertEquals("Alterou Nome e Telefone", AuditoriaUsuarioService.resumoEdicao(List.of(a, b)));
        assertEquals("Alterou Nome, Telefone, Nome, Telefone e mais 1",
                AuditoriaUsuarioService.resumoEdicao(List.of(a, b, a, b, a)));
    }
}
