import { Permissao, TipoConta } from '@/app/core/models/models';

/**
 * Permissões das rotas de admin no modo demonstração: espelho das @HasPermission dos controllers do backend.
 * `[]` = qualquer administrador (pessoas: a regra fina depende do tipo da conta); rota fora da tabela exige
 * ADMINISTRADOR (fechada por padrão, como no backend).
 */
const ROTAS: [string, RegExp, Permissao[]][] = [
    ['GET', /^\/app\/admin\/dashboard$/, []],
    ['*', /^\/app\/admin\/usuarios(\/.*)?$/, []],
    ['GET', /^\/app\/admin\/imoveis\/\d+\/relatorio$/, ['ANUNCIOS_REPORT']],
    ['GET', /^\/app\/admin\/anuncios\/estatisticas$/, ['ANUNCIOS_REPORT']],
    ['GET', /^\/app\/admin\/anuncios\/painel$/, ['ANUNCIOS_LIST']],
    ['GET', /^\/app\/admin\/imoveis(\/\d+)?$/, ['ANUNCIOS_LIST']],
    ['POST', /^\/app\/admin\/imoveis$/, ['ANUNCIOS_CREATE']],
    ['PUT', /^\/app\/admin\/imoveis\/\d+$/, ['ANUNCIOS_UPDATE']],
    ['PATCH', /^\/app\/admin\/imoveis\/\d+\/status$/, ['ANUNCIOS_STATUS']],
    ['DELETE', /^\/app\/admin\/imoveis\/\d+$/, ['ANUNCIOS_DELETE']],
    ['GET', /^\/app\/admin\/contatos(\/etapas)?$/, ['CONTATOS_LIST']],
    ['PATCH', /^\/app\/admin\/contatos\/.+$/, ['CONTATOS_UPDATE']],
    ['GET', /^\/app\/admin\/moderacao\/(denuncias|denuncias\/contador|imoveis\/\d+)$/, ['DENUNCIAS_LIST']],
    ['POST', /^\/app\/admin\/moderacao\/imoveis\/\d+\/acao$/, ['MODERACAO_ACTION']],
    ['POST', /^\/app\/admin\/moderacao\/denuncias\/\d+\/mensagens$/, ['DENUNCIAS_RESPOND']],
    ['POST', /^\/app\/admin\/moderacao\/denuncias\/\d+\/(aprovar|improcedente|apuracao|procedente|reabrir)$/, ['DENUNCIAS_DECIDE']],
    ['GET', /^\/app\/admin\/moderacao\/config$/, ['MODERACAO_INDEX']],
    ['GET', /^\/app\/admin\/moderacao\/(gravidades|tipos)$/, ['MODERACAO_INDEX', 'DENUNCIAS_LIST']],
    ['*', /^\/app\/admin\/moderacao\/(config|gravidades|tipos|automacao).*$/, ['MODERACAO_UPDATE']],
    ['GET', /^\/app\/admin\/configuracao$/, ['CONFIG_INDEX']],
    ['PUT', /^\/app\/admin\/configuracao$/, ['CONFIG_UPDATE']],
    ['GET', /^\/app\/admin\/documentos(\/.*)?$/, ['DOCUMENTOS_LIST']],
    ['POST', /^\/app\/admin\/documentos$/, ['DOCUMENTOS_CREATE']],
    ['DELETE', /^\/app\/admin\/documentos\/\d+$/, ['DOCUMENTOS_DELETE']],
    ['*', /^\/app\/admin\/documentos\/\d+(\/situacao|\/restaurar)?$/, ['DOCUMENTOS_UPDATE']],
    ...crud('avisos', 'AVISOS'),
    ...crud('financeiras', 'FINANCEIRAS'),
    ['GET', /^\/app\/admin\/calendario(\/simular)?$/, ['CALENDARIO_INDEX']],
    ['*', /^\/app\/admin\/calendario\/.+$/, ['CALENDARIO_UPDATE']]
];

function crud(base: string, prefixo: 'AVISOS' | 'FINANCEIRAS'): [string, RegExp, Permissao[]][] {
    return [
        ['GET', new RegExp(`^/app/admin/${base}$`), [`${prefixo}_LIST`]],
        ['POST', new RegExp(`^/app/admin/${base}$`), [`${prefixo}_CREATE`]],
        ['PUT', new RegExp(`^/app/admin/${base}/\\d+$`), [`${prefixo}_UPDATE`]],
        ['DELETE', new RegExp(`^/app/admin/${base}/\\d+$`), [`${prefixo}_DELETE`]]
    ];
}

/** Permissões aceitas pela rota (qualquer uma serve); null = rota fora da tabela (exige ADMINISTRADOR). */
export function permissoesDaRota(metodo: string, url: string): Permissao[] | null {
    const r = ROTAS.find(([m, re]) => (m === '*' || m === metodo) && re.test(url));

    return r ? r[2] : null;
}

const PREFIXO: Record<TipoConta, string> = { CLIENTE: 'CLIENTES', ANUNCIANTE: 'ANUNCIANTES', ADMIN: 'ADMINS' };
const NOME: Record<TipoConta, string> = { CLIENTE: 'clientes', ANUNCIANTE: 'corretores e imobiliárias', ADMIN: 'administradores' };
const VERBO: Record<string, string> = { LIST: 'ver', CREATE: 'cadastrar', UPDATE: 'editar', PASS: 'trocar a senha de', DISABLE: 'desativar ou reativar', DELETE: 'excluir definitivamente' };

export type AcaoPessoa = 'LIST' | 'CREATE' | 'UPDATE' | 'PASS' | 'DISABLE' | 'DELETE';

export function permissaoPessoa(tipo: TipoConta, acao: AcaoPessoa): Permissao {
    return `${PREFIXO[tipo]}_${acao}` as Permissao;
}

export function mensagemPessoa(tipo: TipoConta, acao: AcaoPessoa): string {
    return `Você não tem permissão para ${VERBO[acao]} ${NOME[tipo]}.`;
}
