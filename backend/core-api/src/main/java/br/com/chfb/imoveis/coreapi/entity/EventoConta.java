package br.com.chfb.imoveis.coreapi.entity;

/** O que aconteceu com a conta (auditoria em {@link UsuarioAuditoria}). */
public enum EventoConta {
    /** Conta criada (pelo site ou por um administrador). */
    CRIACAO,
    /** Dados do cadastro alterados (os campos ficam nos detalhes, com o valor antes e depois). */
    EDICAO,
    /** O próprio usuário trocou a senha (em Meus dados, informando a atual). */
    SENHA_ALTERADA,
    /** Um administrador definiu uma senha nova para a conta. */
    SENHA_REDEFINIDA,
    /** Senha trocada pelo fluxo de recuperação ("esqueci minha senha"). */
    SENHA_RECUPERADA,
    /** Conta desativada por um administrador. */
    DESATIVACAO,
    /** Conta reativada (por um administrador ou ao reabrir o julgamento que a baniu). */
    REATIVACAO,
    /** Conta banida pela moderação (denúncias procedentes). */
    BANIMENTO,
    /** Tipo de conta alterado (cliente, anunciante, administrador). */
    TIPO_CONTA,
    /** Permissões de administrador concedidas ou retiradas. */
    PERMISSOES,
    /** Token da API aberta criado. */
    TOKEN_CRIADO,
    /** Permissões (escopos) de um token da API alteradas. */
    TOKEN_ALTERADO,
    /** Token da API aberta revogado. */
    TOKEN_REVOGADO,
    /** O usuário pediu a remoção da conta (LGPD). */
    EXCLUSAO_SOLICITADA,
    /** O usuário desistiu da remoção da conta. */
    EXCLUSAO_CANCELADA
}
