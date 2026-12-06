package br.com.chfb.imoveis.coreapi.entity;

/** De onde veio a alteração registrada na auditoria da conta. */
public enum OrigemEvento {
    /** Um administrador, pelo painel. */
    ADMIN,
    /** O próprio dono da conta. */
    PROPRIO,
    /** Julgamento de denúncias (automático ou de um moderador). */
    MODERACAO,
    /** Tarefa automática do sistema. */
    SISTEMA
}
