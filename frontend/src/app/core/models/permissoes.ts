import { rotuloEscopo } from './escopos-token';

/**
 * Permissões dos administradores (espelho de backend `Permissao.java`). ADMINISTRADOR é a master: vale por todas.
 * O backend confere tudo (@HasPermission nos endpoints e AcessoUsuarios nas pessoas); aqui servem para mostrar só o
 * que a pessoa pode usar (menu, rotas e botões).
 */
export type Permissao =
    | 'ADMINISTRADOR'
    | 'CLIENTES_LIST'
    | 'CLIENTES_CREATE'
    | 'CLIENTES_UPDATE'
    | 'CLIENTES_PASS'
    | 'CLIENTES_DISABLE'
    | 'CLIENTES_DELETE'
    | 'ANUNCIANTES_LIST'
    | 'ANUNCIANTES_CREATE'
    | 'ANUNCIANTES_UPDATE'
    | 'ANUNCIANTES_PASS'
    | 'ANUNCIANTES_DISABLE'
    | 'ANUNCIANTES_DELETE'
    | 'ADMINS_LIST'
    | 'ADMINS_CREATE'
    | 'ADMINS_UPDATE'
    | 'ADMINS_PASS'
    | 'ADMINS_DISABLE'
    | 'ADMINS_DELETE'
    | 'ADMINS_PERMISSIONS'
    | 'ANUNCIOS_LIST'
    | 'ANUNCIOS_CREATE'
    | 'ANUNCIOS_UPDATE'
    | 'ANUNCIOS_STATUS'
    | 'ANUNCIOS_DELETE'
    | 'ANUNCIOS_REPORT'
    | 'CONTATOS_LIST'
    | 'CONTATOS_UPDATE'
    | 'DENUNCIAS_LIST'
    | 'DENUNCIAS_RESPOND'
    | 'DENUNCIAS_DECIDE'
    | 'MODERACAO_ACTION'
    | 'MODERACAO_INDEX'
    | 'MODERACAO_UPDATE'
    | 'CONFIG_INDEX'
    | 'CONFIG_UPDATE'
    | 'DOCUMENTOS_LIST'
    | 'DOCUMENTOS_CREATE'
    | 'DOCUMENTOS_UPDATE'
    | 'DOCUMENTOS_DELETE'
    | 'AVISOS_LIST'
    | 'AVISOS_CREATE'
    | 'AVISOS_UPDATE'
    | 'AVISOS_DELETE'
    | 'FINANCEIRAS_LIST'
    | 'FINANCEIRAS_CREATE'
    | 'FINANCEIRAS_UPDATE'
    | 'FINANCEIRAS_DELETE'
    | 'CALENDARIO_INDEX'
    | 'CALENDARIO_UPDATE'
    /** só de token da API (escopos; ver escopos-token.ts) */
    | 'IMOVEIS_CONSULTA'
    | 'IMOVEIS_CONTATO';

export interface ItemPermissao {
    permissao: Permissao;
    /** Nome curto na tela. */
    rotulo: string;
    /** O que ela libera (tooltip). */
    descricao: string;
}

export interface GrupoPermissoes {
    id: string;
    titulo: string;
    icone: string;
    itens: ItemPermissao[];
}

export interface SecaoPermissoes {
    titulo: string;
    grupos: GrupoPermissoes[];
}

function pessoas(prefixo: 'CLIENTES' | 'ANUNCIANTES' | 'ADMINS', quem: string): ItemPermissao[] {
    return [
        { permissao: `${prefixo}_LIST`, rotulo: 'Ver', descricao: `Abrir a lista de ${quem} e ver o cadastro de cada um.` },
        { permissao: `${prefixo}_CREATE`, rotulo: 'Cadastrar', descricao: `Cadastrar ${quem} novos.` },
        { permissao: `${prefixo}_UPDATE`, rotulo: 'Editar', descricao: `Alterar os dados do cadastro (nome, e-mail, telefone, documentos…) de ${quem}.` },
        { permissao: `${prefixo}_PASS`, rotulo: 'Trocar senha', descricao: `Definir uma nova senha para ${quem}.` },
        { permissao: `${prefixo}_DISABLE`, rotulo: 'Desativar / reativar', descricao: `Desativar a conta de ${quem} (a pessoa perde o acesso na hora) e reativar.` },
        { permissao: `${prefixo}_DELETE`, rotulo: 'Excluir definitivamente', descricao: `Apagar a conta de ${quem} e os dados dela (LGPD). Não pode ser desfeito.` }
    ] as ItemPermissao[];
}

/** Catálogo exibido na edição do administrador, em seções e grupos. */
export const SECOES_PERMISSOES: SecaoPermissoes[] = [
    {
        titulo: 'Pessoas',
        grupos: [
            { id: 'clientes', titulo: 'Clientes', icone: 'pi-users', itens: pessoas('CLIENTES', 'clientes') },
            { id: 'anunciantes', titulo: 'Corretores e imobiliárias', icone: 'pi-id-card', itens: pessoas('ANUNCIANTES', 'corretores e imobiliárias') },
            {
                id: 'admins',
                titulo: 'Administradores',
                icone: 'pi-shield',
                itens: [
                    ...pessoas('ADMINS', 'administradores'),
                    {
                        permissao: 'ADMINS_PERMISSIONS',
                        rotulo: 'Gerir permissões',
                        descricao: 'Conceder e retirar permissões de outros administradores. Só é possível dar ou tirar permissões que você também tem, e ninguém altera as próprias.'
                    }
                ]
            }
        ]
    },
    {
        titulo: 'Anúncios',
        grupos: [
            {
                id: 'anuncios',
                titulo: 'Anúncios',
                icone: 'pi-building',
                itens: [
                    { permissao: 'ANUNCIOS_LIST', rotulo: 'Ver', descricao: 'Abrir a lista de todos os anúncios do site e o resumo de anúncios do painel.' },
                    { permissao: 'ANUNCIOS_CREATE', rotulo: 'Cadastrar', descricao: 'Criar anúncios pela administração.' },
                    { permissao: 'ANUNCIOS_UPDATE', rotulo: 'Editar', descricao: 'Alterar o conteúdo de qualquer anúncio (textos, fotos, valores, endereço).' },
                    { permissao: 'ANUNCIOS_STATUS', rotulo: 'Mudar situação', descricao: 'Ativar, pausar, concluir ou bloquear anúncios.' },
                    { permissao: 'ANUNCIOS_DELETE', rotulo: 'Excluir', descricao: 'Excluir anúncios.' },
                    { permissao: 'ANUNCIOS_REPORT', rotulo: 'Relatórios', descricao: 'Ver o relatório de cada anúncio (visitas, contatos) e as estatísticas gerais.' }
                ]
            },
            {
                id: 'contatos',
                titulo: 'Contatos recebidos',
                icone: 'pi-inbox',
                itens: [
                    { permissao: 'CONTATOS_LIST', rotulo: 'Ver', descricao: 'Ver os contatos que os visitantes enviaram pelos anúncios.' },
                    { permissao: 'CONTATOS_UPDATE', rotulo: 'Atualizar', descricao: 'Mudar a etapa do atendimento e marcar contatos como lidos.' }
                ]
            }
        ]
    },
    {
        titulo: 'Moderação',
        grupos: [
            {
                id: 'denuncias',
                titulo: 'Denúncias',
                icone: 'pi-flag',
                itens: [
                    { permissao: 'DENUNCIAS_LIST', rotulo: 'Ver', descricao: 'Ver as denúncias e as pendências de cada anúncio. Quem tem esta permissão também recebe os avisos de denúncia.' },
                    { permissao: 'DENUNCIAS_RESPOND', rotulo: 'Responder', descricao: 'Enviar mensagens nas denúncias (ao anunciante ou notas internas).' },
                    { permissao: 'DENUNCIAS_DECIDE', rotulo: 'Julgar', descricao: 'Aprovar a correção, julgar procedente ou improcedente, abrir apuração e reabrir denúncias.' },
                    { permissao: 'MODERACAO_ACTION', rotulo: 'Agir no anúncio', descricao: 'Tomar ação direta num anúncio denunciado (suspender, banir, liberar).' }
                ]
            },
            {
                id: 'moderacao',
                titulo: 'Regras e automações',
                icone: 'pi-sliders-h',
                itens: [
                    { permissao: 'MODERACAO_INDEX', rotulo: 'Ver', descricao: 'Ver as regras de moderação, os tipos de denúncia e as gravidades.' },
                    { permissao: 'MODERACAO_UPDATE', rotulo: 'Alterar', descricao: 'Alterar regras, tipos e gravidades, e rodar a automação na hora.' }
                ]
            }
        ]
    },
    {
        titulo: 'Site e conteúdo',
        grupos: [
            {
                id: 'config',
                titulo: 'Configurações do site',
                icone: 'pi-cog',
                itens: [
                    { permissao: 'CONFIG_INDEX', rotulo: 'Ver', descricao: 'Abrir as configurações do site (identidade, SEO, tema, topos, contato e regras).' },
                    { permissao: 'CONFIG_UPDATE', rotulo: 'Alterar', descricao: 'Salvar mudanças nas configurações do site. Vale para o site inteiro na hora.' }
                ]
            },
            {
                id: 'documentos',
                titulo: 'Documentos',
                icone: 'pi-file',
                itens: [
                    { permissao: 'DOCUMENTOS_LIST', rotulo: 'Ver', descricao: 'Ver os documentos do site (termos, privacidade…), as versões e os aceites.' },
                    { permissao: 'DOCUMENTOS_CREATE', rotulo: 'Cadastrar', descricao: 'Criar documentos novos.' },
                    { permissao: 'DOCUMENTOS_UPDATE', rotulo: 'Editar', descricao: 'Editar documentos (gera nova versão), ativar, desativar e restaurar.' },
                    { permissao: 'DOCUMENTOS_DELETE', rotulo: 'Excluir', descricao: 'Excluir documentos.' }
                ]
            },
            {
                id: 'avisos',
                titulo: 'Avisos e cookies',
                icone: 'pi-megaphone',
                itens: [
                    { permissao: 'AVISOS_LIST', rotulo: 'Ver', descricao: 'Ver os avisos e o banner de cookies.' },
                    { permissao: 'AVISOS_CREATE', rotulo: 'Cadastrar', descricao: 'Criar avisos.' },
                    { permissao: 'AVISOS_UPDATE', rotulo: 'Editar', descricao: 'Alterar avisos e o banner de cookies.' },
                    { permissao: 'AVISOS_DELETE', rotulo: 'Excluir', descricao: 'Excluir avisos.' }
                ]
            }
        ]
    },
    {
        titulo: 'Cadastros de apoio',
        grupos: [
            {
                id: 'financeiras',
                titulo: 'Financeiras',
                icone: 'pi-calculator',
                itens: [
                    { permissao: 'FINANCEIRAS_LIST', rotulo: 'Ver', descricao: 'Ver as financeiras cadastradas.' },
                    { permissao: 'FINANCEIRAS_CREATE', rotulo: 'Cadastrar', descricao: 'Cadastrar financeiras.' },
                    { permissao: 'FINANCEIRAS_UPDATE', rotulo: 'Editar', descricao: 'Alterar financeiras (nome, logo, simulador).' },
                    { permissao: 'FINANCEIRAS_DELETE', rotulo: 'Excluir', descricao: 'Excluir financeiras.' }
                ]
            },
            {
                id: 'calendario',
                titulo: 'Calendário',
                icone: 'pi-calendar',
                itens: [
                    { permissao: 'CALENDARIO_INDEX', rotulo: 'Ver', descricao: 'Ver o expediente e os feriados (usados nos prazos da moderação e nas visitas).' },
                    { permissao: 'CALENDARIO_UPDATE', rotulo: 'Alterar', descricao: 'Alterar o expediente e cadastrar, editar ou excluir feriados.' }
                ]
            }
        ]
    }
];

/** Todas as permissões do catálogo (sem a master). */
export const TODAS_PERMISSOES: Permissao[] = SECOES_PERMISSOES.flatMap((s) => s.grupos.flatMap((g) => g.itens.map((i) => i.permissao)));

/** Rótulo completo ("Clientes · Ver") para histórico e mensagens. */
export function rotuloPermissao(p: string): string {
    if (p === 'ADMINISTRADOR') return 'Acesso total';
    if (p === 'IMOVEIS_CONSULTA' || p === 'IMOVEIS_CONTATO') return rotuloEscopo(p) ?? p;
    for (const s of SECOES_PERMISSOES) {
        for (const g of s.grupos) {
            const i = g.itens.find((x) => x.permissao === p);
            if (i) return `${g.titulo} · ${i.rotulo}`;
        }
    }

    return p;
}

/** Permissões que de fato valem (com ADMINISTRADOR, todas). */
export function permissoesEfetivas(gravadas: readonly Permissao[] | null | undefined): Set<Permissao> {
    if (!gravadas?.length) return new Set();

    return gravadas.includes('ADMINISTRADOR') ? new Set<Permissao>(['ADMINISTRADOR', ...TODAS_PERMISSOES]) : new Set(gravadas);
}
