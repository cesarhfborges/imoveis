import type { Perfil } from './models';
import type { Permissao } from './permissoes';

/**
 * Escopos dos tokens da API aberta (espelho de backend `EscoposToken.java`): as mesmas permissões do sistema,
 * limitadas ao que a API expõe. O token vale pela interseção dos escopos dele com o que o dono pode no momento.
 */
export interface ItemEscopo {
    permissao: Permissao;
    rotulo: string;
    descricao: string;
}

export interface GrupoEscopos {
    id: string;
    titulo: string;
    icone: string;
    itens: ItemEscopo[];
}

/** Catálogo da tela de tokens. A descrição fala do que o sistema integrado poderá fazer. */
export const GRUPOS_ESCOPOS: GrupoEscopos[] = [
    {
        id: 'imoveis',
        titulo: 'Imóveis publicados',
        icone: 'pi pi-search',
        itens: [
            { permissao: 'IMOVEIS_CONSULTA', rotulo: 'Consultar', descricao: 'Buscar e ver os anúncios publicados no site, como um visitante.' },
            { permissao: 'IMOVEIS_CONTATO', rotulo: 'Falar com o anunciante', descricao: 'Ver o telefone do anunciante e enviar mensagens sobre um imóvel.' }
        ]
    },
    {
        id: 'anuncios',
        titulo: 'Anúncios',
        icone: 'pi pi-home',
        itens: [
            { permissao: 'ANUNCIOS_LIST', rotulo: 'Ver', descricao: 'Listar os anúncios e abrir cada um (inclusive os pausados).' },
            { permissao: 'ANUNCIOS_CREATE', rotulo: 'Cadastrar', descricao: 'Criar anúncios novos.' },
            { permissao: 'ANUNCIOS_UPDATE', rotulo: 'Editar', descricao: 'Alterar textos, fotos, valores e endereço dos anúncios.' },
            { permissao: 'ANUNCIOS_STATUS', rotulo: 'Mudar situação', descricao: 'Ativar, pausar ou concluir anúncios.' },
            { permissao: 'ANUNCIOS_DELETE', rotulo: 'Excluir', descricao: 'Excluir anúncios.' },
            { permissao: 'ANUNCIOS_REPORT', rotulo: 'Relatórios', descricao: 'Ver visitas, contatos e favoritos de cada anúncio e as estatísticas.' }
        ]
    },
    {
        id: 'contatos',
        titulo: 'Contatos recebidos',
        icone: 'pi pi-inbox',
        itens: [
            { permissao: 'CONTATOS_LIST', rotulo: 'Ver', descricao: 'Ler as mensagens que os visitantes enviaram pelos anúncios.' },
            { permissao: 'CONTATOS_UPDATE', rotulo: 'Atualizar', descricao: 'Mudar a etapa do atendimento e fazer anotações.' }
        ]
    }
];

export const ESCOPOS_PUBLICOS: Permissao[] = ['IMOVEIS_CONSULTA', 'IMOVEIS_CONTATO'];
export const ESCOPOS_GESTAO: Permissao[] = GRUPOS_ESCOPOS.filter((g) => g.id !== 'imoveis').flatMap((g) => g.itens.map((i) => i.permissao));

/** O que um token deste perfil pode receber (mesma regra do backend; usado pelo modo demonstração). */
export function escoposDisponiveis(perfil: Perfil, permissoesDoDono: ReadonlySet<Permissao>): Permissao[] {
    if (perfil === 'CORRETOR') return [...ESCOPOS_PUBLICOS, ...ESCOPOS_GESTAO];
    if (perfil === 'ADMIN') return [...ESCOPOS_PUBLICOS, ...ESCOPOS_GESTAO.filter((p) => permissoesDoDono.has(p))];

    return [];
}

/** Rótulo completo ("Anúncios · Ver") de um escopo, ou null se não for escopo de token. */
export function rotuloEscopo(p: string): string | null {
    for (const g of GRUPOS_ESCOPOS) {
        const i = g.itens.find((x) => x.permissao === p);

        if (i) return `${g.titulo} · ${i.rotulo}`;
    }

    return null;
}
