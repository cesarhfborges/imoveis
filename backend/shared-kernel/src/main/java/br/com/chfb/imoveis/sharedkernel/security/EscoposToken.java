package br.com.chfb.imoveis.sharedkernel.security;

import java.util.Collection;
import java.util.EnumSet;
import java.util.Set;

/**
 * Escopos dos tokens da API aberta: as mesmas {@link Permissao permissões} do sistema, limitadas ao que a API expõe.
 * <ul>
 *     <li>{@link #PUBLICOS}: consulta de imóveis e mensagem ao anunciante, disponíveis para qualquer dono de token;</li>
 *     <li>{@link #GESTAO}: anúncios e contatos. O corretor/imobiliária tem todos (sobre os próprios anúncios); o
 *     administrador, só os que tiver no painel.</li>
 * </ul>
 * O token vale, a cada chamada, pela interseção dos escopos dele com o que o dono pode hoje: se o dono perde uma
 * permissão, o token perde junto.
 */
public final class EscoposToken {

    public static final Set<Permissao> PUBLICOS = EnumSet.of(Permissao.IMOVEIS_CONSULTA, Permissao.IMOVEIS_CONTATO);

    public static final Set<Permissao> GESTAO = EnumSet.of(Permissao.ANUNCIOS_LIST, Permissao.ANUNCIOS_CREATE,
            Permissao.ANUNCIOS_UPDATE, Permissao.ANUNCIOS_STATUS, Permissao.ANUNCIOS_DELETE, Permissao.ANUNCIOS_REPORT,
            Permissao.CONTATOS_LIST, Permissao.CONTATOS_UPDATE);

    /** Todos os escopos que existem (catálogo da tela de tokens). */
    public static final Set<Permissao> TODOS = todos();

    private EscoposToken() {
    }

    private static Set<Permissao> todos() {
        Set<Permissao> s = EnumSet.copyOf(PUBLICOS);
        s.addAll(GESTAO);
        return s;
    }

    /**
     * O que um token com este perfil pode receber.
     *
     * @param permissoesDoDono permissões efetivas do dono no painel (só contam para o perfil ADMIN)
     */
    public static Set<Permissao> disponiveis(Perfil perfil, Collection<Permissao> permissoesDoDono) {
        Set<Permissao> s = EnumSet.copyOf(PUBLICOS);
        if (perfil == Perfil.CORRETOR) {
            s.addAll(GESTAO);
        } else if (perfil == Perfil.ADMIN && permissoesDoDono != null) {
            Set<Permissao> donas = Permissao.efetivas(permissoesDoDono);
            GESTAO.stream().filter(donas::contains).forEach(s::add);
        }
        return s;
    }

    /** O que o token vale agora: escopos dele ∩ o que o dono pode. */
    public static Set<Permissao> efetivos(Collection<Permissao> escopos, Perfil perfil,
            Collection<Permissao> permissoesDoDono) {
        Set<Permissao> s = EnumSet.noneOf(Permissao.class);
        if (escopos != null) {
            s.addAll(escopos);
        }
        s.retainAll(disponiveis(perfil, permissoesDoDono));
        return s;
    }
}
