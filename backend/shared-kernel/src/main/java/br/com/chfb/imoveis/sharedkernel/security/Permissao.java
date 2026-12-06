package br.com.chfb.imoveis.sharedkernel.security;

import java.util.Collection;
import java.util.EnumSet;
import java.util.Set;

/**
 * Permissões de um administrador na área /admin. A sessão de ADMIN recebe cada permissão como uma autoridade do
 * Spring Security (com o próprio nome, sem prefixo), e as regras de {@code /app/admin/**} e {@code /api/v1/admin/**}
 * conferem a permissão da rota.
 * <p>
 * {@link #ADMINISTRADOR} é a permissão master: vale por todas as outras.
 * <p>
 * Os tokens da API aberta usam as mesmas permissões como <b>escopos</b> (ver {@link EscoposToken}).
 * <p>
 * Contas de pessoas usam o mesmo conjunto por tipo de conta (CLIENTES_, ANUNCIANTES_, ADMINS_): a permissão exigida
 * depende do tipo da conta alvo, conferida no serviço (ver {@code AcessoUsuarios}).
 */
public enum Permissao {
    ADMINISTRADOR,

    CLIENTES_LIST, CLIENTES_CREATE, CLIENTES_UPDATE, CLIENTES_PASS, CLIENTES_DISABLE, CLIENTES_DELETE,
    ANUNCIANTES_LIST, ANUNCIANTES_CREATE, ANUNCIANTES_UPDATE, ANUNCIANTES_PASS, ANUNCIANTES_DISABLE, ANUNCIANTES_DELETE,
    ADMINS_LIST, ADMINS_CREATE, ADMINS_UPDATE, ADMINS_PASS, ADMINS_DISABLE, ADMINS_DELETE, ADMINS_PERMISSIONS,

    ANUNCIOS_LIST, ANUNCIOS_CREATE, ANUNCIOS_UPDATE, ANUNCIOS_STATUS, ANUNCIOS_DELETE, ANUNCIOS_REPORT,
    CONTATOS_LIST, CONTATOS_UPDATE,

    DENUNCIAS_LIST, DENUNCIAS_RESPOND, DENUNCIAS_DECIDE, MODERACAO_ACTION,
    MODERACAO_INDEX, MODERACAO_UPDATE,

    CONFIG_INDEX, CONFIG_UPDATE,
    DOCUMENTOS_LIST, DOCUMENTOS_CREATE, DOCUMENTOS_UPDATE, DOCUMENTOS_DELETE,
    AVISOS_LIST, AVISOS_CREATE, AVISOS_UPDATE, AVISOS_DELETE,
    FINANCEIRAS_LIST, FINANCEIRAS_CREATE, FINANCEIRAS_UPDATE, FINANCEIRAS_DELETE,
    CALENDARIO_INDEX, CALENDARIO_UPDATE,

    /**
     * Escopos só de token da API aberta (não aparecem no painel): consultar os imóveis publicados e enviar mensagem
     * a anunciantes em nome do dono do token. Qualquer dono de token pode concedê-los (ver {@link EscoposToken}).
     */
    IMOVEIS_CONSULTA, IMOVEIS_CONTATO;

    /** Nome da autoridade no Spring Security (sem o prefixo ROLE_ dos perfis). */
    public String authority() {
        return name();
    }

    /** O que as permissões gravadas dão na prática: com ADMINISTRADOR, todas; senão, as próprias. */
    public static Set<Permissao> efetivas(Collection<Permissao> gravadas) {
        if (gravadas == null || gravadas.isEmpty()) {
            return EnumSet.noneOf(Permissao.class);
        }
        return gravadas.contains(ADMINISTRADOR) ? EnumSet.allOf(Permissao.class) : EnumSet.copyOf(gravadas);
    }
}
