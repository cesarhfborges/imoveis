import { HttpParams, HttpRequest } from '@angular/common/http';
import { AnunciantePerfil, AnuncianteResumo, CONDICOES, ETAPAS_CONTATO, EtapaContato, ImovelParecido, ItemQualidade, MercadoAnuncio, ClientePainel, CondicaoAnuncio, Finalidade, ContagemTipo, Financeira, QuedaPreco, FatiaPainel, PainelAnuncios, PeriodoPainel, PontoDia, ExibicaoTelefone, FotoImovel, ImovelDetalhe, ImovelFiltro, ImovelResumo, ORIGENS_FOTO, OrigemFoto, PageResponse, Perfil, RelatorioAnuncio, Sessao, StatusVisita, StatusAnuncio, TIPOS, TipoImovel, TipoAnunciante, TipoConta, AlteracaoCampo, DetalhesAuditoria, EventoConta, OrigemEvento, pendenciasPerfilPublico, tipoConta, tipoLabel } from '@/app/core/models/models';
import { DocumentosDemo } from './demo-documentos';
import { AcaoPessoa, mensagemPessoa, permissaoPessoa, permissoesDaRota } from './demo-permissoes';
import { Permissao, permissoesEfetivas } from '@/app/core/models/permissoes';
import { ESCOPOS_GESTAO, ESCOPOS_PUBLICOS, escoposDisponiveis } from '@/app/core/models/escopos-token';

/** Tokens antigos do modo demonstração (sem escopos) valem por todos, como na migration V52. */
const TODOS_ESCOPOS: Permissao[] = [...ESCOPOS_PUBLICOS, ...ESCOPOS_GESTAO];
import { documentoValido } from '@/app/core/pipes/documentos';

/** Primeira execução da remoção (03:00) depois dos dias de espera; espelha SolicitacaoExclusaoService. */
function dataDaRemocao(pedido: Date, dias: number): Date {
    const minimo = new Date(pedido.getTime() + dias * 86400000);
    const remocao = new Date(minimo);
    remocao.setHours(3, 0, 0, 0);
    if (remocao < minimo) remocao.setDate(remocao.getDate() + 1);
    return remocao;
}
import { DemoDb, DemoToken as DemoUsuarioToken, DemoImovel, DemoUsuario, criarDemoDb, financeirasDemo, fotosMock, perfilDemo } from './demo-data';

/**
 * "Backend de mentira" que imita as rotas /app/** do Spring Boot dentro do navegador.
 * Só entra em ação quando a API real não responde (site publicado como arquivos estáticos).
 * Os dados ficam no localStorage, então cadastros e anúncios persistem entre visitas.
 */
export class DemoError {
    constructor(
        public status: number,
        public message: string
    ) {}
}

const DB_KEY = 'imoveis.demo.db';
const SESSAO_KEY = 'imoveis.demo.sessao';

/** Papéis gravados pelo admin: corretor perde o de cliente; as demais contas sempre têm o de cliente (como no backend). */
function papeisDoAdmin(papeis: Perfil[] | undefined): Perfil[] {
    const s = new Set<Perfil>(papeis ?? []);
    if (s.has('CORRETOR')) s.delete('CLIENTE');
    else s.add('CLIENTE');
    return Array.from(s);
}

/** Campos do cadastro que entram na auditoria (espelha AuditoriaUsuarioService.retrato). */
function retratoConta(u: DemoUsuario): Record<string, string | null> {
    const t = (v: unknown) => (v === null || v === undefined || v === '' ? null : String(v));
    const tipo = u.papeis.includes('ADMIN') ? 'Administrador' : u.papeis.includes('CORRETOR') ? 'Anunciante' : 'Cliente';
    const x = u as DemoUsuario & Record<string, unknown>;

    return {
        Nome: t(u.nome),
        'E-mail de acesso': t(u.email),
        'Tipo de conta': tipo,
        Telefone: t(u.telefone),
        'CPF/CNPJ': t(u.documento),
        'Tipo de anunciante': t(u.tipoAnunciante),
        'Razão social': t(x['razaoSocial']),
        CRECI: t(u.creci),
        'UF do CRECI': t(x['creciUf']),
        Cargo: t(u.cargo),
        WhatsApp: t(x['whatsapp']),
        'E-mail de contato': t(x['emailContato']),
        Site: t(x['site']),
        Instagram: t(x['instagram']),
        Facebook: t(x['facebook']),
        Sobre: t(x['sobre']),
        'Regiões de atuação': t(x['regioesAtuacao']),
        'Atuando desde': t(x['atuandoDesde']),
        'Perfil público': x['perfilPublico'] ? 'Sim' : 'Não',
        Foto: t(u.fotoUrl),
        Capa: t(x['capaUrl']),
        CEP: t(x['cep']),
        Logradouro: t(x['logradouro']),
        Número: t(x['numero']),
        Complemento: t(x['complemento']),
        Bairro: t(x['bairro']),
        Cidade: t(x['cidade']),
        UF: t(x['uf']),
        'Localização no mapa': x['latitude'] != null && x['longitude'] != null ? `${x['latitude']}, ${x['longitude']}` : null
    };
}

function diferencasRetrato(antes: Record<string, string | null>, depois: Record<string, string | null>): AlteracaoCampo[] {
    const n = (v: string | null | undefined) => (v && v.trim() ? v.trim() : null);
    const corta = (v: string | null) => (v && v.length > 500 ? v.slice(0, 499) + '…' : v);

    return Object.keys(depois)
        .filter((c) => n(antes[c]) !== n(depois[c]))
        .map((campo) => ({ campo, antes: corta(n(antes[campo])), depois: corta(n(depois[campo])) }));
}

function resumoEdicao(a: AlteracaoCampo[]): string {
    const c = a.map((x) => x.campo);
    if (c.length > 4) return `Alterou ${c.slice(0, 4).join(', ')} e mais ${c.length - 4}`;

    return c.length === 1 ? `Alterou ${c[0]}` : `Alterou ${c.slice(0, -1).join(', ')} e ${c[c.length - 1]}`;
}

/** Permissões gravadas do administrador (bancos antigos: admin sem o campo tem acesso total). */
function gravadas(u: DemoUsuario): Permissao[] {
    return u.papeis.includes('ADMIN') ? (u.permissoes ?? ['ADMINISTRADOR']) : [];
}

/** Com ADMINISTRADOR as demais são redundantes: grava só a master. */
function normalizarPermissoes(p: Permissao[]): Permissao[] {
    return p.includes('ADMINISTRADOR') ? ['ADMINISTRADOR'] : [...new Set(p)];
}

function permitidos(papeis: Perfil[]): Perfil[] {
    const s = new Set<Perfil>();
    // igual ao backend (Perfil.permitidosPara): admin entra como todos; corretor/imobiliária só como corretor, mesmo
    // que um cadastro antigo guardado no navegador ainda traga o papel de cliente
    if (papeis.includes('ADMIN')) ['ADMIN', 'CORRETOR', 'CLIENTE'].forEach((p) => s.add(p as Perfil));
    else if (papeis.includes('CORRETOR')) s.add('CORRETOR');
    else if (papeis.includes('CLIENTE')) s.add('CLIENTE');
    return (['CLIENTE', 'CORRETOR', 'ADMIN'] as Perfil[]).filter((p) => s.has(p));
}

/** Converte uma foto salva por versões antigas do modo demonstração para { url, origem }. */
function origemFotoAntiga(f: unknown): FotoImovel {
    if (typeof f === 'string') return { url: f, origem: 'NAO_INFORMADO' };
    const o = f as { url: string; origem?: OrigemFoto; editadaIa?: boolean };
    return { url: o.url, origem: o.origem ?? (o.editadaIa ? 'IA' : 'NAO_INFORMADO') };
}

/** Data local em yyyy-MM-dd. */
function diaIso(d: Date): string {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function periodoValido(dias: number): PeriodoPainel {
    return dias === 7 || dias === 90 ? dias : 30;
}

const media = (v: number[]) => v.reduce((t, x) => t + x, 0) / v.length;
const arred = (n: number) => Math.round(n * 100) / 100;
function mediana(v: number[]): number {
    const o = [...v].sort((a, b) => a - b);
    const m = Math.floor(o.length / 2);
    return o.length % 2 ? o[m] : (o[m - 1] + o[m]) / 2;
}

/** Espelha PainelService.prefixoEndereco: início do endereço até o primeiro trecho com número. */
function prefixoEndereco(endereco: string | null): string {
    const partes = (endereco ?? '').trim().toUpperCase().split(/[\s,]+/).filter(Boolean);
    const i = partes.findIndex((p) => /\d/.test(p));
    return i >= 0 ? partes.slice(0, i + 1).join(' ') : partes.length >= 2 ? partes.slice(0, 2).join(' ') : '';
}

/** Espelha PainelRepository.parecidos: "distância" entre dois anúncios (menor = mais parecido). */
function parecido(ref: DemoImovel, i: DemoImovel): { distancia: number; item: ImovelParecido } {
    const rad = (g: number) => (g * Math.PI) / 180;
    const km =
        ref.latitude != null && ref.longitude != null && i.latitude != null && i.longitude != null
            ? 6371 * 2 * Math.asin(Math.sqrt(Math.sin(rad(i.latitude - ref.latitude) / 2) ** 2 + Math.cos(rad(ref.latitude)) * Math.cos(rad(i.latitude)) * Math.sin(rad(i.longitude - ref.longitude) / 2) ** 2))
            : null;
    const prefixo = prefixoEndereco(ref.endereco);
    const mesmaRua = prefixo !== '' && (i.endereco ?? '').toUpperCase().startsWith(prefixo);
    const proporcao = (a: number | null, b: number | null, peso: number, teto: number, semValor: number) => ((a ?? 0) > 0 ? ((b ?? 0) > 0 ? Math.min(Math.abs(Math.log(b! / a!)) * peso, teto) : semValor) : 0);
    const diferenca = (a: number | null, b: number | null, peso: number, teto: number, semValor: number) => (a != null ? (b != null ? Math.min(Math.abs(b - a) * peso, teto) : semValor) : 0);
    const distancia =
        (km != null ? Math.min(km, 3) : i.bairro.toLowerCase() === ref.bairro.toLowerCase() ? 0 : 1.5) +
        (mesmaRua ? 0 : 1) +
        ((ref.areaUtil ?? 0) > 0 ? proporcao(ref.areaUtil, i.areaUtil, 3, 3, 1) : 1) +
        proporcao(ref.areaTotal, i.areaTotal, 2, 2, 1) +
        diferenca(ref.quartos, i.quartos, 0.7, 2, 0.7) +
        diferenca(ref.suites, i.suites, 0.3, 1, 0) +
        diferenca(ref.vagas, i.vagas, 0.4, 1.2, 0);
    return {
        distancia,
        item: {
            id: i.id,
            codigo: 'IM-' + String(i.id).padStart(6, '0'),
            titulo: i.titulo,
            bairro: i.bairro,
            endereco: i.endereco,
            preco: i.preco,
            areaUtil: i.areaUtil,
            areaTotal: i.areaTotal,
            quartos: i.quartos,
            suites: i.suites,
            vagas: i.vagas,
            precoM2: (i.areaUtil ?? 0) > 0 ? arred(i.preco / i.areaUtil!) : null,
            distanciaKm: km != null ? Math.round(km * 10) / 10 : null,
            mesmaRua,
            semelhanca: Math.round(Math.max(0, 100 - (distancia * 100) / 13.2))
        }
    };
}

/** Espelha QualidadeAnuncio do backend: checklist e nota (0 a 100). */
function qualidadeAnuncio(i: DemoImovel): { nota: number; itens: ItemQualidade[] } {
    const texto = (s: string | null) => (s ?? '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
    const fotos = i.fotos?.length ?? 0;
    const titulo = texto(i.titulo).length;
    const descricao = texto(i.descricao).length;
    const caract = i.caracteristicas?.length ?? 0;
    const falta = [!i.endereco?.trim() && 'o endereço', !i.numero?.trim() && 'o número', !i.cep?.trim() && 'o CEP'].filter((x): x is string => !!x);
    const itens: ItemQualidade[] = [
        { chave: 'fotos', rotulo: 'Pelo menos 8 fotos', ok: fotos >= 8, detalhe: fotos === 0 ? 'O anúncio não tem fotos.' : fotos >= 8 ? `${fotos} fotos.` : `Tem ${fotos} ${fotos === 1 ? 'foto' : 'fotos'}; mostre todos os ambientes, a fachada e as áreas comuns.` },
        { chave: 'titulo', rotulo: 'Título descritivo', ok: titulo >= 25, detalhe: titulo >= 25 ? `Título com ${titulo} caracteres.` : `Título curto (${titulo} caracteres); diga o tipo, o diferencial e a região.` },
        { chave: 'descricao', rotulo: 'Descrição completa', ok: descricao >= 300, detalhe: descricao === 0 ? 'Sem descrição.' : descricao >= 300 ? `Descrição com ${descricao} caracteres.` : `Descrição com ${descricao} caracteres; o ideal é 300 ou mais.` },
        { chave: 'caracteristicas', rotulo: 'Características marcadas', ok: caract >= 5, detalhe: `${caract} ${caract === 1 ? 'característica' : 'características'}${caract >= 5 ? '.' : '; marque pelo menos 5 (piscina, portaria, varanda…).'}` },
        { chave: 'area', rotulo: 'Área útil informada', ok: (i.areaUtil ?? 0) > 0, detalhe: (i.areaUtil ?? 0) > 0 ? `${i.areaUtil} m².` : 'Sem área útil: o anúncio fica sem valor do m² e fora do filtro por área.' },
        { chave: 'endereco', rotulo: 'Endereço completo', ok: !falta.length, detalhe: !falta.length ? 'Endereço, número e CEP preenchidos.' : `Falta ${falta.length === 1 ? falta[0] : falta.slice(0, -1).join(', ') + ' e ' + falta[falta.length - 1]}.` },
        { chave: 'mapa', rotulo: 'Localização no mapa', ok: i.latitude != null && i.longitude != null, detalhe: i.latitude != null && i.longitude != null ? 'Aparece no mapa da busca.' : 'Sem ponto no mapa: o anúncio não aparece em "Ver no mapa".' }
    ];
    return { nota: Math.round((itens.filter((x) => x.ok).length * 100) / itens.length), itens };
}

/** Série dos últimos `dias` (terminando hoje, ou `deslocamento` dias antes), um ponto por dia. */
function serieDias(dias: number, valor: (dia: string) => number, deslocamento = 0): PontoDia[] {
    const hoje = new Date();
    return Array.from({ length: dias }, (_, k) => {
        const d = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - deslocamento - (dias - 1 - k));
        const dia = diaIso(d);
        return { dia, total: valor(dia) };
    });
}

export class DemoBackend {
    private db: DemoDb;

    constructor() {
        this.db = this.carregar();
    }

    private carregar(): DemoDb {
        try {
            const raw = localStorage.getItem(DB_KEY);
            if (raw) {
                const db = JSON.parse(raw) as DemoDb;
                if (db.versao === 1) {
                    db.imoveis.forEach((i) => {
                        i.aceitaFgts ??= false;
                        i.aceitaPermuta ??= false;
                        i.escrituraRegistrada ??= false;
                        i.quitado ??= false;
                        // bancos de demonstração antigos não tinham fotos: usa as fotos de teste
                        if (!i.fotos || i.fotos.length === 0) i.fotos = fotosMock(i.id - 1);
                        // versões antigas guardavam só a URL ou { url, editadaIa }; hoje é { url, origem }
                        i.fotos = (i.fotos as unknown[]).map((f) => origemFotoAntiga(f));
                    });
                    // bancos antigos não tinham o perfil público: completa os anunciantes de exemplo
                    db.usuarios.forEach((u) => {
                        if (u.perfilPublico === undefined) Object.assign(u, perfilDemo(u.id));
                    });
                    db.financeiras ??= financeirasDemo();
                    return db;
                }
            }
        } catch {
            /* recria */
        }
        const db = criarDemoDb();
        this.salvarDb(db);
        return db;
    }

    private salvarDb(db = this.db) {
        try {
            localStorage.setItem(DB_KEY, JSON.stringify(db));
        } catch {
            /* sem espaço: segue em memória */
        }
    }

    private sessao(): { usuarioId: number; perfil: Perfil } | null {
        try {
            const raw = sessionStorage.getItem(SESSAO_KEY);
            return raw ? JSON.parse(raw) : null;
        } catch {
            return null;
        }
    }

    private setSessao(s: { usuarioId: number; perfil: Perfil } | null) {
        if (s) sessionStorage.setItem(SESSAO_KEY, JSON.stringify(s));
        else sessionStorage.removeItem(SESSAO_KEY);
    }

    private exigir(...perfis: Perfil[]): { u: DemoUsuario; perfil: Perfil } {
        const s = this.sessao();
        const u = s ? this.db.usuarios.find((x) => x.id === s.usuarioId && x.ativo) : undefined;
        if (!s || !u) throw new DemoError(401, 'Faça login para continuar.');
        if (perfis.length && !perfis.includes(s.perfil)) throw new DemoError(403, 'Seu perfil não tem acesso a este recurso.');
        return { u, perfil: s.perfil };
    }

    private nextId() {
        this.db.seq += 1;
        return this.db.seq;
    }

    /** Responde a uma requisição; lança DemoError para erros HTTP. */
    handle(req: HttpRequest<any>): unknown {
        const url = req.url.replace(/^https?:\/\/[^/]+/, '').split('?')[0];
        const m = req.method;
        const p = req.params;
        const body = req.body ?? {};
        let r: RegExpMatchArray | null;

        // ---- permissões da administração (espelho das @HasPermission do backend)
        if (url.startsWith('/app/admin/')) this.conferirRotaAdmin(m, url);

        // ---- auth
        if (url === '/app/auth/csrf') return { headerName: 'X-XSRF-TOKEN', parameterName: '_csrf', token: 'demo' };
        if (url === '/app/auth/me') return this.sessaoDto();
        if (url === '/app/auth/login' && m === 'POST') return this.login(body);
        if (url === '/app/auth/registro' && m === 'POST') return this.registro(body);
        if (url === '/app/auth/perfil' && m === 'POST') {
            const { u } = this.exigir();
            if (body.perfil === 'ADMIN') throw new DemoError(403, 'Administradores entram pela página /admin');
            if (!permitidos(u.papeis).includes(body.perfil)) throw new DemoError(403, 'Sua conta não tem esse perfil');
            this.setSessao({ usuarioId: u.id, perfil: body.perfil });
            return this.sessaoDto();
        }
        if (url === '/app/auth/logout') {
            this.setSessao(null);
            return null;
        }

        // ---- visitas (público, cliente e anunciante)
        if (/^\/app\/(public\/imoveis\/\d+\/visitas|conta\/visitas|corretor\/visitas)/.test(url)) return this.visitas(url, m, body ?? {});

        // ---- público
        if (url === '/app/public/configuracao') return this.db.config;
        if (url === '/app/public/imoveis') return this.buscar(this.filtro(p), 'ATIVO');
        if (url === '/app/public/imoveis/destaques') return this.destaques(Number(p.get('limite') ?? 8));
        if (url === '/app/public/imoveis/opcoes') return this.opcoes();
        if (url === '/app/public/imoveis/contagem-tipos') return this.contagem(this.filtro(p));
        if (url === '/app/public/imoveis/mapa')
            return this.filtrar(this.filtro(p), 'ATIVO')
                .filter((i) => i.latitude != null)
                .map((i) => this.resumo(i));
        if ((r = url.match(/^\/app\/public\/imoveis\/(\d+)\/similares$/))) return this.similares(+r[1]);
        if ((r = url.match(/^\/app\/public\/imoveis\/(\d+)\/contato$/)) && m === 'POST') return this.contato(+r[1], body);
        if ((r = url.match(/^\/app\/public\/imoveis\/(\d+)$/))) {
            const i = this.db.imoveis.find((x) => x.id === +r![1] && x.status === 'ATIVO');
            if (!i) throw new DemoError(404, 'Imóvel não encontrado');
            i.visualizacoes++;
            const logado = this.sessao();
            if (logado && this.db.config.vistosRecentes !== false) {
                this.db.vistos = [{ usuarioId: logado.usuarioId, imovelId: i.id, em: new Date().toISOString() }, ...(this.db.vistos ?? []).filter((v) => !(v.usuarioId === logado.usuarioId && v.imovelId === i.id))].slice(0, 300);
            }
            const chave = `${i.id}|${diaIso(new Date())}`;
            this.db.visitasDiarias = { ...this.db.visitasDiarias, [chave]: (this.db.visitasDiarias?.[chave] ?? 0) + 1 };
            this.salvarDb();
            const modo = this.db.config.telefoneAnunciante ?? 'MOSTRAR';
            // logado já recebe o número completo (como no backend)
            return this.detalhe(i, modo === 'MOSTRAR_APENAS_LOGADO' && this.sessao() ? 'MOSTRAR' : modo);
        }
        // ---- diretório e perfil público de anunciantes
        if (url === '/app/public/anunciantes') return this.anunciantes(p);
        if ((r = url.match(/^\/app\/public\/anunciantes\/(\d+)$/))) return this.perfilAnunciante(+r[1]);
        if ((r = url.match(/^\/app\/public\/anunciantes\/(\d+)\/telefone$/))) {
            const modo = this.db.config.telefoneAnunciante ?? 'MOSTRAR';
            if (modo === 'OCULTAR') throw new DemoError(404, 'Telefone não disponível');
            if (modo === 'MOSTRAR_APENAS_LOGADO' && !this.sessao()) throw new DemoError(401, 'Entre na sua conta para ver o telefone do anunciante');
            const a = this.anunciantePublico(+r[1]);
            const tel = a.telefone || a.whatsapp;
            if (!tel) throw new DemoError(404, 'Telefone não disponível');
            return { telefone: tel, whatsapp: a.whatsapp ?? null };
        }
        if ((r = url.match(/^\/app\/public\/imoveis\/(\d+)\/telefone$/))) {
            const modo = this.db.config.telefoneAnunciante ?? 'MOSTRAR';
            if (modo === 'OCULTAR') throw new DemoError(404, 'Telefone não disponível');
            if (modo === 'MOSTRAR_APENAS_LOGADO' && !this.sessao()) throw new DemoError(401, 'Entre na sua conta para ver o telefone do anunciante');
            const i = this.db.imoveis.find((x) => x.id === +r![1] && x.status === 'ATIVO');
            const tel = this.db.usuarios.find((u) => u.id === i?.anuncianteId)?.telefone;
            if (!tel) throw new DemoError(404, 'Telefone não disponível');
            return { telefone: tel };
        }

        // ---- documentos do site (termos, privacidade, código de conduta…)
        if (url === '/app/public/documentos') return this.docs().publicos();
        if (url === '/app/public/documentos/cadastro') return this.docs().exigidosNoCadastro((p.get('perfil') ?? 'CLIENTE') as Perfil);
        if ((r = url.match(/^\/app\/public\/documentos\/([a-z0-9-]+)$/))) return this.docs().porSlug(r[1]);
        if (url === '/app/conta/documentos/pendentes') {
            const { u, perfil } = this.exigir();
            return this.docs().pendentes(u.id, perfil);
        }
        if (url === '/app/conta/documentos/aceites' && m === 'POST') {
            this.docs().aceitar(this.exigir().u.id, body.itens);
            return null;
        }
        if (url.startsWith('/app/admin/documentos')) {
            this.exigir('ADMIN');
            return this.docs().rota(url, m, body, p.get('excluidos') === 'true');
        }

        // ---- financeiras
        if (url === '/app/public/financeiras') return this.financeirasDb().filter((f) => f.ativo).sort((a, b) => a.nome.localeCompare(b.nome));
        if (url === '/app/admin/financeiras' || url.startsWith('/app/admin/financeiras/')) {
            this.exigir('ADMIN');
            return this.financeirasAdmin(url, m, body);
        }

        // ---- painel do cliente
        if (url === '/app/conta/painel') return this.painelCliente(this.exigir().u.id);
        if (url === '/app/conta/favoritos/quedas') return this.quedas(this.exigir().u.id);
        // histórico "Vistos recentemente" (espelha ContaPainelService.vistos)
        if (url === '/app/conta/vistos' || url.startsWith('/app/conta/vistos/')) {
            const { u } = this.exigir();
            const todos = this.db.vistos ?? [];
            if (m === 'DELETE') {
                const id = url.match(/\/(\d+)$/)?.[1];
                this.db.vistos = todos.filter((v) => v.usuarioId !== u.id || (id !== undefined && v.imovelId !== +id));
                this.salvarDb();
                return null;
            }
            const page = Number(p.get('page') ?? 0);
            const size = Number(p.get('size') ?? 24);
            if (this.db.config.vistosRecentes === false) return { content: [], page, size, totalElements: 0, totalPages: 0 };
            const lista = todos
                .filter((v) => v.usuarioId === u.id)
                .sort((a, b) => b.em.localeCompare(a.em))
                .flatMap((v) => {
                    const i = this.db.imoveis.find((x) => x.id === v.imovelId && x.status === 'ATIVO');
                    return i ? [{ imovel: this.resumo(i), vistoEm: v.em }] : [];
                });
            return { content: lista.slice(page * size, page * size + size), page, size, totalElements: lista.length, totalPages: Math.ceil(lista.length / size) };
        }
        if (url === '/app/conta/favoritos/comparar') {
            const { u } = this.exigir();
            const meus = new Set(this.db.favoritos.filter((f) => f.usuarioId === u.id).map((f) => f.imovelId));
            const ids = [...new Set((p.get('ids') ?? '').split(',').map(Number).filter((id) => meus.has(id)))].slice(0, 4);
            const modo = this.db.config.telefoneAnunciante ?? 'MOSTRAR';
            return ids.flatMap((id) => {
                const i = this.db.imoveis.find((x) => x.id === id);
                return i ? [this.detalhe(i, modo === 'MOSTRAR_APENAS_LOGADO' ? 'MOSTRAR' : modo)] : [];
            });
        }

        // ---- conta
        // envio da foto/capa é tratado mais abaixo (junto com /app/uploads), não em conta()
        if (url.startsWith('/app/conta') && url !== '/app/conta/foto' && url !== '/app/conta/capa') return this.conta(url, m, body);

        // ---- gestão (corretor/admin)
        if ((r = url.match(/^\/app\/(corretor|admin)\/(imoveis|anuncios|contatos)(.*)$/))) {
            const area = r[1] as 'corretor' | 'admin';
            const ctx = this.exigir(area === 'admin' ? 'ADMIN' : 'CORRETOR');
            return this.gestao(ctx, r[2] + r[3], m, body, p);
        }

        // ---- admin
        if (url.startsWith('/app/admin')) {
            this.exigir('ADMIN');
            return this.admin(url, m, body, p);
        }
        if (url === '/app/uploads' || url === '/app/conta/foto' || url === '/app/conta/capa') {
            // foto de perfil: qualquer usuário logado; demais imagens: corretor e admin
            if (url === '/app/uploads') this.exigir('CORRETOR', 'ADMIN');
            else this.exigir();
            const arquivo: File | null = body instanceof FormData ? (body.get('arquivo') as File) : null;
            if (!arquivo) throw new DemoError(400, 'Envie um arquivo');
            if (arquivo.size > 1_500_000) throw new DemoError(413, 'No modo demonstração o limite é 1,5 MB por imagem');
            return null; // tratado no interceptor (lê o arquivo como data URL)
        }
        throw new DemoError(404, 'Recurso não encontrado (modo demonstração)');
    }

    // ------------------------------------------------------------------ auth

    private sessaoDto(): Sessao {
        const s = this.sessao();
        const u = s ? this.db.usuarios.find((x) => x.id === s.usuarioId && x.ativo) : undefined;
        if (!s || !u) return { autenticado: false, usuario: null, perfil: null, perfisDisponiveis: [], permissoes: [] };
        return {
            autenticado: true,
            usuario: { id: u.id, nome: u.nome, email: u.email, telefone: u.telefone, creci: u.creci, fotoUrl: u.fotoUrl },
            perfil: s.perfil,
            perfisDisponiveis: permitidos(u.papeis),
            permissoes: s.perfil === 'ADMIN' ? [...permissoesEfetivas(gravadas(u))] : []
        };
    }

    private login(b: any): Sessao {
        const admin = b.area === 'admin';
        if (admin && b.perfil !== 'ADMIN') throw new DemoError(400, 'Na área administrativa o perfil deve ser ADMIN');
        if (!admin && b.perfil === 'ADMIN') throw new DemoError(403, 'Administradores entram pela página /admin');
        const u = this.db.usuarios.find(
            (x) =>
                x.email.toLowerCase() ===
                    String(b.email ?? '')
                        .trim()
                        .toLowerCase() && x.senha === b.senha
        );
        if (!u) throw new DemoError(401, 'E-mail ou senha inválidos');
        if (!u.ativo) throw new DemoError(403, 'Conta desativada. Fale com o suporte.');
        if (!permitidos(u.papeis).includes(b.perfil)) throw new DemoError(403, 'Sua conta não tem acesso como ' + String(b.perfil).toLowerCase());
        u.ultimoAcesso = new Date().toISOString();
        this.salvarDb();
        this.setSessao({ usuarioId: u.id, perfil: b.perfil });
        return this.sessaoDto();
    }

    private registro(b: any): Sessao {
        if (!b.nome || !b.email || !b.senha || String(b.senha).length < 8) throw new DemoError(400, 'Preencha nome, e-mail e uma senha com pelo menos 8 caracteres');
        if (b.tipo === 'ADMIN') throw new DemoError(403, 'Cadastro de administrador não é permitido');
        if (b.tipo === 'CORRETOR' && !this.db.config.permitirCadastroCorretor) throw new DemoError(403, 'O cadastro de corretores está fechado no momento');
        if (b.tipo === 'CORRETOR' && !b.creci) throw new DemoError(400, 'Informe o CRECI para anunciar');
        const email = String(b.email).trim().toLowerCase();
        if (this.db.usuarios.some((x) => x.email === email)) throw new DemoError(409, 'Já existe uma conta com este e-mail');
        this.docs().validarCadastro(b.tipo, b.aceites);
        const u: DemoUsuario = {
            id: this.nextId(),
            nome: b.nome,
            email,
            senha: b.senha,
            telefone: b.telefone ?? null,
            creci: b.creci ?? null,
            documento: b.tipo === 'CORRETOR' ? (b.documento ?? null) : this.cpfCliente(null, b.documento),
            tipoAnunciante: b.tipo === 'CORRETOR' ? (b.tipoAnunciante ?? 'CORRETOR') : null,
            fotoUrl: null,
            ativo: true,
            papeis: b.tipo === 'CORRETOR' ? ['CORRETOR'] : ['CLIENTE'],
            ultimoAcesso: new Date().toISOString(),
            criadoEm: new Date().toISOString()
        };
        this.db.usuarios.push(u);
        this.auditar(u, u, 'CRIACAO', `Cadastro pelo site como ${b.tipo === 'CORRETOR' ? 'anunciante' : 'cliente'}`);
        const exigidos = new Set(this.docs().exigidosNoCadastro(b.tipo).map((d) => d.id));
        this.db.documentoAceites = [...(this.db.documentoAceites ?? []), ...((b.aceites ?? []) as { documentoId: number; versao: number }[]).filter((a) => exigidos.has(a.documentoId)).map((a) => ({ ...a, usuarioId: u.id, em: new Date().toISOString() }))];
        this.salvarDb();
        this.setSessao({ usuarioId: u.id, perfil: b.tipo });
        return this.sessaoDto();
    }

    // ------------------------------------------------------------------ busca

    private filtro(p: HttpParams): ImovelFiltro {
        const num = (k: string) => (p.has(k) ? Number(p.get(k)) : null);
        return {
            q: p.get('q'),
            finalidade: p.get('finalidade') as any,
            tipo: p.getAll('tipo') as TipoImovel[] | null,
            uf: p.get('uf'),
            cidade: p.get('cidade'),
            bairro: p.get('bairro'),
            quartos: num('quartos'),
            vagas: num('vagas'),
            suites: num('suites'),
            precoMin: num('precoMin'),
            precoMax: num('precoMax'),
            areaMin: num('areaMin'),
            areaMax: num('areaMax'),
            lancamento: p.get('lancamento') === 'true' ? true : null,
            destaque: p.get('destaque') === 'true' ? true : null,
            status: p.get('status') as StatusAnuncio | null,
            anunciante: num('anunciante'),
            ordem: p.get('ordem'),
            page: num('page'),
            size: num('size')
        };
    }

    private filtrar(f: ImovelFiltro, status: StatusAnuncio | null, anunciante?: number): DemoImovel[] {
        const low = (s: string | null | undefined) => (s ?? '').toLowerCase();
        let lista = this.db.imoveis.filter((i) => {
            if (status && i.status !== status) return false;
            if (!status && f.status && i.status !== f.status) return false;
            if (anunciante != null && i.anuncianteId !== anunciante) return false;
            // ?anunciante=ID na busca pública (página do perfil do anunciante)
            if (anunciante == null && f.anunciante != null && i.anuncianteId !== f.anunciante) return false;
            if (f.finalidade && i.finalidade !== f.finalidade) return false;
            if (f.tipo && f.tipo.length && !f.tipo.includes(i.tipo)) return false;
            if (f.uf && low(i.uf) !== low(f.uf)) return false;
            if (f.cidade && low(i.cidade) !== low(f.cidade)) return false;
            if (f.bairro && low(i.bairro) !== low(f.bairro)) return false;
            if (f.quartos && (i.quartos ?? 0) < f.quartos) return false;
            if (f.vagas && (i.vagas ?? 0) < f.vagas) return false;
            if (f.suites && (i.suites ?? 0) < f.suites) return false;
            if (f.precoMin != null && i.preco < f.precoMin) return false;
            if (f.precoMax != null && i.preco > f.precoMax) return false;
            if (f.areaMin != null && (i.areaUtil ?? 0) < f.areaMin) return false;
            if (f.areaMax != null && (i.areaUtil ?? 0) > f.areaMax) return false;
            if (f.lancamento && !i.lancamento) return false;
            if (f.destaque && !i.destaque) return false;
            if (f.q) {
                const t = low(f.q);
                const cod = 'im-' + String(i.id).padStart(6, '0');
                if (![i.titulo, i.bairro, i.cidade, i.endereco, cod].some((x) => low(x).includes(t))) return false;
            }
            return true;
        });
        const ordem = f.ordem;
        const data = (i: DemoImovel) => new Date(i.criadoEm).getTime();
        lista = [...lista].sort((a, b) => {
            switch (ordem) {
                case 'menor-preco':
                    return a.preco - b.preco;
                case 'maior-preco':
                    return b.preco - a.preco;
                case 'maior-area':
                    return (b.areaUtil ?? 0) - (a.areaUtil ?? 0);
                case 'mais-vistos':
                    return b.visualizacoes - a.visualizacoes;
                case 'recentes':
                    return data(b) - data(a);
                default:
                    return Number(b.destaque) - Number(a.destaque) || data(b) - data(a);
            }
        });
        return lista;
    }

    private buscar(f: ImovelFiltro, status: StatusAnuncio | null, anunciante?: number): PageResponse<ImovelResumo> {
        const todos = this.filtrar(f, status, anunciante);
        const size = Math.min(Math.max(f.size ?? 12, 1), 60);
        const page = Math.max(f.page ?? 0, 0);
        return {
            content: todos.slice(page * size, page * size + size).map((i) => this.resumo(i)),
            page,
            size,
            totalElements: todos.length,
            totalPages: Math.ceil(todos.length / size)
        };
    }

    private destaques(limite: number): ImovelResumo[] {
        const ativos = this.filtrar({ ordem: 'recentes' }, 'ATIVO');
        const lista = [...ativos.filter((i) => i.destaque), ...ativos.filter((i) => !i.destaque)];
        return lista.slice(0, limite).map((i) => this.resumo(i));
    }

    private similares(id: number): ImovelResumo[] {
        const base = this.db.imoveis.find((i) => i.id === id);
        if (!base) return [];
        return this.filtrar({ finalidade: base.finalidade, tipo: [base.tipo], cidade: base.cidade }, 'ATIVO')
            .filter((i) => i.id !== id)
            .slice(0, 4)
            .map((i) => this.resumo(i));
    }

    private opcoes() {
        const mapa = new Map<string, { uf: string; cidade: string; bairros: string[] }>();
        for (const i of this.db.imoveis.filter((x) => x.status === 'ATIVO')) {
            const k = i.uf + '|' + i.cidade;
            if (!mapa.has(k)) mapa.set(k, { uf: i.uf, cidade: i.cidade, bairros: [] });
            const loc = mapa.get(k)!;
            if (!loc.bairros.includes(i.bairro)) loc.bairros.push(i.bairro);
        }
        const localidades = [...mapa.values()].sort((a, b) => a.cidade.localeCompare(b.cidade));
        localidades.forEach((l) => l.bairros.sort((a, b) => a.localeCompare(b)));
        return { tipos: TIPOS, localidades };
    }

    private contagem(f: ImovelFiltro): ContagemTipo[] {
        const base = this.filtrar({ ...f, tipo: null }, 'ATIVO');
        return TIPOS.map((t) => ({ tipo: t.value, label: t.label, total: base.filter((i) => i.tipo === t.value).length })).sort((a, b) => b.total - a.total);
    }

    private resumo(i: DemoImovel): ImovelResumo {
        const a = this.db.usuarios.find((u) => u.id === i.anuncianteId);
        const desc = (i.descricao ?? '').replace(/\s+/g, ' ').trim();
        return {
            id: i.id,
            codigo: 'IM-' + String(i.id).padStart(6, '0'),
            titulo: i.titulo,
            finalidade: i.finalidade,
            tipo: i.tipo,
            tipoDescricao: tipoLabel(i.tipo),
            status: i.status,
            preco: i.preco,
            condominio: i.condominio,
            areaUtil: i.areaUtil,
            quartos: i.quartos,
            suites: i.suites,
            banheiros: i.banheiros,
            vagas: i.vagas,
            uf: i.uf,
            cidade: i.cidade,
            bairro: i.bairro,
            endereco: i.endereco,
            numero: i.numero,
            latitude: i.latitude,
            longitude: i.longitude,
            descricaoCurta: desc.length > 220 ? desc.slice(0, 217) + '...' : desc,
            anuncianteCreci: a?.creci ?? null,
            anuncianteFoto: a?.fotoUrl ?? null,
            fotoCapa: i.fotos[0]?.url ?? null,
            fotoCapaIa: i.fotos[0]?.origem === 'IA',
            totalFotos: i.fotos.length,
            lancamento: i.lancamento,
            destaque: i.destaque,
            aceitaFinanciamento: !!i.aceitaFinanciamento,
            aceitaFgts: !!i.aceitaFgts,
            visualizacoes: i.visualizacoes,
            anuncianteId: i.anuncianteId,
            anuncianteNome: a?.nome ?? null,
            criadoEm: i.criadoEm
        };
    }

    /** Gestão (dono/admin) vê o telefone completo; o site público segue a configuração. */
    private detalhe(i: DemoImovel, modoTelefone: ExibicaoTelefone = 'MOSTRAR'): ImovelDetalhe {
        const a = this.db.usuarios.find((u) => u.id === i.anuncianteId);
        const tel = a?.telefone || null;
        const telefone = !tel || modoTelefone === 'OCULTAR' ? null : modoTelefone === 'MOSTRAR_APENAS_LOGADO' ? tel.slice(0, Math.max(0, tel.length - 4)) : tel;
        const telefoneCompleto = !!tel && modoTelefone === 'MOSTRAR';
        const { anuncianteId, financeirasTodas, financeirasIds, ...resto } = i;
        const todas = financeirasTodas ?? i.aceitaFinanciamento;
        const ids = todas ? [] : (financeirasIds ?? []);
        return {
            ...resto,
            condicoes: i.condicoes ?? [],
            contratoMinimoMeses: i.contratoMinimoMeses ?? null,
            noitesMinimas: i.noitesMinimas ?? null,
            hospedesMaximo: i.hospedesMaximo ?? null,
            taxaLimpeza: i.taxaLimpeza ?? null,
            horarioCheckin: i.horarioCheckin ?? null,
            horarioCheckout: i.horarioCheckout ?? null,
            financeirasTodas: todas,
            financeirasIds: ids,
            financeiras: this.financeirasDoAnuncio(i),
            codigo: 'IM-' + String(i.id).padStart(6, '0'),
            tipoDescricao: tipoLabel(i.tipo),
            anunciante: a ? { id: a.id, nome: a.nome, telefone, telefoneCompleto, creci: a.creci, fotoUrl: a.fotoUrl, perfilPublico: this.temPerfilPublico(a) } : null
        };
    }

    private contato(id: number, b: any) {
        const i = this.db.imoveis.find((x) => x.id === id && x.status === 'ATIVO');
        if (!i) throw new DemoError(404, 'Imóvel não encontrado');
        if (!b.nome || !b.email || !b.mensagem) throw new DemoError(400, 'Preencha nome, e-mail e mensagem');
        const c = { id: this.nextId(), imovelId: id, nome: b.nome, email: b.email, telefone: b.telefone ?? null, mensagem: b.mensagem, lido: false, criadoEm: new Date().toISOString(), usuarioId: this.sessao()?.usuarioId ?? null };
        this.db.contatos.push(c);
        this.salvarDb();
        return this.contatoDto(c);
    }

    private contatoDto(c: DemoDb['contatos'][number]) {
        const i = this.db.imoveis.find((x) => x.id === c.imovelId);
        return { ...c, etapa: c.etapa ?? (c.lido ? 'EM_ATENDIMENTO' : 'NOVO'), etapaEm: c.etapaEm ?? null, anotacoes: c.anotacoes ?? null, imovelCodigo: 'IM-' + String(c.imovelId).padStart(6, '0'), imovelTitulo: i?.titulo ?? '' };
    }

    // ------------------------------------------------------------------ conta

    private temPerfilPublico(u: DemoUsuario): boolean {
        return u.ativo && !!u.perfilPublico && u.papeis.includes('CORRETOR');
    }

    private anunciantePublico(id: number): DemoUsuario {
        const u = this.db.usuarios.find((x) => x.id === id && this.temPerfilPublico(x));
        if (!u) throw new DemoError(404, 'Perfil não encontrado');
        return u;
    }

    private totalAtivos(id: number): number {
        return this.db.imoveis.filter((i) => i.anuncianteId === id && i.status === 'ATIVO').length;
    }

    private anunciantes(p: HttpParams): AnuncianteResumo[] {
        const sem = (s: string | null | undefined) => (s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
        const tipo = p.get('tipo');
        const cidade = sem(p.get('cidade'));
        const q = sem(p.get('q'));
        return this.db.usuarios
            .filter((u) => this.temPerfilPublico(u))
            .filter((u) => !tipo || (u.tipoAnunciante === 'IMOBILIARIA' ? 'IMOBILIARIA' : 'CORRETOR') === tipo)
            .filter((u) => !cidade || sem(u.cidade) === cidade)
            .filter((u) => !q || [u.nome, u.razaoSocial, u.bairro, u.cidade].some((c) => sem(c).includes(q)))
            .map((u) => ({
                id: u.id,
                nome: u.nome,
                tipo: (u.tipoAnunciante === 'IMOBILIARIA' ? 'IMOBILIARIA' : 'CORRETOR') as TipoAnunciante,
                fotoUrl: u.fotoUrl,
                creci: u.creci,
                creciUf: u.creciUf ?? null,
                bairro: u.bairro ?? null,
                cidade: u.cidade ?? null,
                uf: u.uf ?? null,
                latitude: u.latitude ?? null,
                longitude: u.longitude ?? null,
                totalAnuncios: this.totalAtivos(u.id)
            }))
            .sort((a, b) => b.totalAnuncios - a.totalAnuncios || a.nome.localeCompare(b.nome));
    }

    private perfilAnunciante(id: number): AnunciantePerfil {
        const u = this.anunciantePublico(id);
        const modoConfig = this.db.config.telefoneAnunciante ?? 'MOSTRAR';
        const modo = modoConfig === 'MOSTRAR_APENAS_LOGADO' && this.sessao() ? 'MOSTRAR' : modoConfig;
        const tel = u.telefone || u.whatsapp || null;
        return {
            id: u.id,
            nome: u.nome,
            tipo: u.tipoAnunciante === 'IMOBILIARIA' ? 'IMOBILIARIA' : 'CORRETOR',
            razaoSocial: u.razaoSocial ?? null,
            fotoUrl: u.fotoUrl,
            capaUrl: u.capaUrl ?? null,
            creci: u.creci,
            creciUf: u.creciUf ?? null,
            sobre: u.sobre ?? null,
            regioesAtuacao: u.regioesAtuacao ?? null,
            atuandoDesde: u.atuandoDesde ?? null,
            site: u.site ?? null,
            instagram: u.instagram ?? null,
            facebook: u.facebook ?? null,
            emailContato: u.emailContato ?? null,
            telefone: !tel || modo === 'OCULTAR' ? null : modo === 'MOSTRAR' ? tel : tel.slice(0, Math.max(0, tel.length - 4)),
            telefoneCompleto: !!tel && modo === 'MOSTRAR',
            whatsapp: modo === 'MOSTRAR' ? (u.whatsapp ?? null) : null,
            cep: u.cep ?? null,
            logradouro: u.logradouro ?? null,
            numero: u.numero ?? null,
            complemento: u.complemento ?? null,
            bairro: u.bairro ?? null,
            cidade: u.cidade ?? null,
            uf: u.uf ?? null,
            latitude: u.latitude ?? null,
            longitude: u.longitude ?? null,
            membroDesde: u.criadoEm,
            totalAnuncios: this.totalAtivos(u.id)
        };
    }

    private usuarioDto(u: DemoUsuario) {
        const { senha, ...resto } = u;
        return { ...resto, cargo: u.cargo ?? null, permissoes: gravadas(u), perfisPermitidos: permitidos(u.papeis) };
    }

    // ------------------------------------------------------------ permissões (espelho do backend)

    private minhasPermissoes(): Set<Permissao> {
        const { u, perfil } = this.exigir('ADMIN');

        return perfil === 'ADMIN' ? permissoesEfetivas(gravadas(u)) : new Set();
    }

    private conferirRotaAdmin(m: string, url: string) {
        const minhas = this.minhasPermissoes();
        if (minhas.has('ADMINISTRADOR')) return;
        const aceitas = permissoesDaRota(m, url);
        if (aceitas === null) throw new DemoError(403, 'Somente administradores com acesso total podem usar este recurso.');
        if (aceitas.length && !aceitas.some((p) => minhas.has(p))) throw new DemoError(403, `Você não tem permissão para esta ação (${aceitas.join(' ou ')}).`);
    }

    private exigirPessoa(tipo: TipoConta, acao: AcaoPessoa) {
        if (!this.minhasPermissoes().has(permissaoPessoa(tipo, acao))) throw new DemoError(403, mensagemPessoa(tipo, acao));
    }

    /** Administrador só é alterado por quem tem todas as permissões dele. */
    private exigirSobre(alvo: DemoUsuario) {
        const minhas = this.minhasPermissoes();
        if (alvo.papeis.includes('ADMIN') && [...permissoesEfetivas(gravadas(alvo))].some((p) => !minhas.has(p))) {
            throw new DemoError(403, 'Este administrador tem permissões que você não tem: você não pode alterá-lo.');
        }
    }

    /** Nunca fica sem nenhum administrador com acesso total ativo. */
    private garantirOutroAdministrador(alvo: DemoUsuario) {
        const ehMaster = (u: DemoUsuario) => u.ativo && u.papeis.includes('ADMIN') && gravadas(u).includes('ADMINISTRADOR');
        if (ehMaster(alvo) && this.db.usuarios.filter(ehMaster).length <= 1) {
            throw new DemoError(422, 'Este é o único administrador com acesso total ativo. Dê acesso total a outro administrador antes.');
        }
    }

    // ------------------------------------------------------------ auditoria da conta (espelho do backend)

    /** Registros da auditoria; converte o histórico antigo (só permissões) na primeira leitura. */
    private auditoriaDb() {
        if (!this.db.auditoria) {
            this.db.auditoria = (this.db.permissaoHistorico ?? []).map((h) => ({
                id: h.id,
                usuarioId: h.usuarioId,
                em: h.em,
                evento: 'PERMISSOES' as EventoConta,
                origem: 'ADMIN' as OrigemEvento,
                autorId: h.alteradoPorId,
                autorNome: h.alteradoPorNome,
                resumo: 'Permissões alteradas',
                ip: null,
                detalhes: { adicionadas: h.adicionadas, removidas: h.removidas }
            }));
            delete this.db.permissaoHistorico;
        }

        return this.db.auditoria;
    }

    /** autor nulo = moderação/sistema; autor = alvo → o próprio usuário; senão, a administração. */
    private auditar(alvo: DemoUsuario, autor: DemoUsuario | null, evento: EventoConta, resumo: string, detalhes: DetalhesAuditoria | null = null, origem?: OrigemEvento) {
        this.auditoriaDb().push({
            id: this.nextId(),
            usuarioId: alvo.id,
            em: new Date().toISOString(),
            evento,
            origem: origem ?? (!autor ? 'SISTEMA' : autor.id === alvo.id ? 'PROPRIO' : 'ADMIN'),
            autorId: autor?.id ?? null,
            autorNome: autor?.nome ?? null,
            resumo,
            ip: null,
            detalhes
        });
    }

    private registrarHistorico(alvo: DemoUsuario, autor: DemoUsuario, entram: Permissao[], saem: Permissao[]) {
        const partes = [entram.length ? `${entram.length} ${entram.length === 1 ? 'concedida' : 'concedidas'}` : '', saem.length ? `${saem.length} ${saem.length === 1 ? 'retirada' : 'retiradas'}` : ''].filter(Boolean);
        this.auditar(alvo, autor, 'PERMISSOES', 'Permissões: ' + partes.join(', '), { adicionadas: [...entram].sort(), removidas: [...saem].sort() });
    }

    /** Uma entrada para os dados alterados e outra, à parte, se o tipo de conta mudou (como no backend). */
    private auditarEdicao(u: DemoUsuario, autor: DemoUsuario, antes: Record<string, string | null>) {
        const mudou = diferencasRetrato(antes, retratoConta(u));
        const tipo = mudou.filter((a) => a.campo === 'Tipo de conta');
        const dados = mudou.filter((a) => a.campo !== 'Tipo de conta');
        if (tipo.length) this.auditar(u, autor, 'TIPO_CONTA', `Tipo de conta: ${tipo[0].antes} → ${tipo[0].depois}`, { alteracoes: tipo });
        if (dados.length) this.auditar(u, autor, 'EDICAO', resumoEdicao(dados), { alteracoes: dados });
    }

    /** Dados adicionais da página do administrador (ausentes = não mexe). */
    private aplicarAdicionais(u: DemoUsuario, a: any) {
        if (!a) return;
        const v = (s: unknown) => (typeof s === 'string' && s.trim() ? s.trim() : null);
        Object.assign(u, {
            fotoUrl: v(a.fotoUrl),
            cargo: v(a.cargo),
            whatsapp: v(a.whatsapp),
            emailContato: v(a.emailContato),
            sobre: v(a.sobre),
            cep: v(a.cep),
            logradouro: v(a.logradouro),
            numero: v(a.numero),
            complemento: v(a.complemento),
            bairro: v(a.bairro),
            cidade: v(a.cidade),
            uf: v(a.uf)
        });
    }

    /** O formulário muda algum dado do cadastro (fora senha e situação)? */
    private mudaDados(u: DemoUsuario, b: any): boolean {
        const v = (s: unknown) => (typeof s === 'string' && s.trim() ? s.trim() : null);
        const d = (s: unknown) => (typeof s === 'string' ? s.replace(/\D/g, '') || null : null);
        const basicos =
            String(b.nome ?? '').trim() !== u.nome ||
            String(b.email ?? '').trim().toLowerCase() !== u.email ||
            d(b.telefone) !== d(u.telefone) ||
            v(b.creci) !== v(u.creci) ||
            d(b.documento) !== d(u.documento) ||
            (b.papeis?.includes('CORRETOR') && b.tipoAnunciante != null && b.tipoAnunciante !== u.tipoAnunciante);
        if (basicos || !b.adicionais) return !!basicos;
        const a = b.adicionais;

        return (
            v(a.fotoUrl) !== (u.fotoUrl ?? null) ||
            v(a.cargo) !== (u.cargo ?? null) ||
            d(a.whatsapp) !== d(u.whatsapp) ||
            v(a.emailContato) !== (u.emailContato ?? null) ||
            v(a.sobre) !== (u.sobre ?? null) ||
            d(a.cep) !== d(u.cep) ||
            (['logradouro', 'numero', 'complemento', 'bairro', 'cidade', 'uf'] as const).some((k) => v(a[k]) !== (u[k] ?? null))
        );
    }

    /** Espelha UsuarioService.aplicarDocumento: CPF para corretor, CNPJ para imobiliária; só valida o que mudou. */
    /** CPF opcional da conta de cliente (como no backend): em branco fica sem CPF; só valida quando muda. */
    private cpfCliente(atual: string | null, documento: string | null | undefined): string | null {
        const doc = String(documento ?? '').replace(/\D/g, '') || null;
        if (doc && doc !== atual && !documentoValido(doc, false)) throw new DemoError(400, 'CPF inválido. Confira os números.');
        return doc;
    }

    private documentoAnunciante(u: { documento: string | null; tipoAnunciante: string | null }, tipo: TipoAnunciante | null | undefined, documento: string | null | undefined, vazioMantem: boolean) {
        const novoTipo: TipoAnunciante = tipo ?? (u.tipoAnunciante === 'IMOBILIARIA' ? 'IMOBILIARIA' : 'CORRETOR');
        let doc: string | null = String(documento ?? '').replace(/\D/g, '') || null;
        if (!doc && vazioMantem) doc = u.documento;
        const mudou = doc !== u.documento || novoTipo !== u.tipoAnunciante;
        const imobiliaria = novoTipo === 'IMOBILIARIA';
        if (mudou && doc && !documentoValido(doc, imobiliaria)) throw new DemoError(400, imobiliaria ? 'CNPJ inválido. Confira os números.' : 'CPF inválido. Confira os números.');
        return { tipoAnunciante: novoTipo, documento: doc, ...(imobiliaria ? {} : { razaoSocial: null }) };
    }

    /** Espelha VisitaService: horários de seg a sex 8h–18h e sáb 8h–12h (blocos de 1 h, 2 h de antecedência). */
    private visitas(url: string, m: string, b: any): unknown {
        const lista = (this.db.visitas ??= []);
        const andamento = ['SOLICITADA', 'CONFIRMADA', 'NOVO_HORARIO'];
        const imovel = (id: number) => this.db.imoveis.find((i) => i.id === id);
        const pessoa = (id: number | undefined) => {
            const u = this.db.usuarios.find((x) => x.id === id);
            return u ? { id: u.id, nome: u.nome, email: u.email, telefone: u.telefone } : null;
        };
        const dto = (v: (typeof lista)[number], lado: 'cliente' | 'anunciante') => {
            const i = imovel(v.imovelId);
            return { ...v, imovelCodigo: 'IM-' + String(v.imovelId).padStart(6, '0'), imovelTitulo: i?.titulo ?? '', bairro: i?.bairro ?? '', cidade: i?.cidade ?? '', fotoCapa: i?.fotos[0]?.url ?? null, pessoa: lado === 'anunciante' ? pessoa(v.clienteId) : pessoa(i?.anuncianteId) };
        };
        const livres = (imovelId: number) => {
            const ocupados = new Set(lista.filter((v) => v.imovelId === imovelId && andamento.includes(v.status)).map((v) => new Date(v.inicio).getTime()));
            const minimo = Date.now() + 2 * 3600_000;
            const dias: { dia: string; horarios: string[] }[] = [];
            for (let d = 0; d <= 14; d++) {
                const base = new Date();
                base.setDate(base.getDate() + d);
                const semana = base.getDay();
                const fim = semana === 0 ? 0 : semana === 6 ? 12 : 18;
                const horarios: string[] = [];
                for (let h = 8; h < fim; h++) {
                    const t = new Date(base.getFullYear(), base.getMonth(), base.getDate(), h).getTime();
                    if (t >= minimo && !ocupados.has(t)) horarios.push(new Date(t).toISOString());
                }
                if (horarios.length) dias.push({ dia: diaIso(base), horarios });
            }
            return dias;
        };
        let r: RegExpMatchArray | null;
        if ((r = url.match(/^\/app\/public\/imoveis\/(\d+)\/visitas\/horarios$/))) {
            if (this.db.config.agendamentoVisita === false) throw new DemoError(403, 'O agendamento de visitas está desativado no momento');
            return livres(+r[1]);
        }
        if (url.startsWith('/app/conta/visitas')) {
            const { u } = this.exigir();
            if (url === '/app/conta/visitas' && m === 'GET') return lista.filter((v) => v.clienteId === u.id).map((v) => dto(v, 'cliente'));
            if (url === '/app/conta/visitas' && m === 'POST') {
                if (this.db.config.agendamentoVisita === false) throw new DemoError(403, 'O agendamento de visitas está desativado no momento');
                const i = imovel(b.imovelId);
                if (!i || i.status !== 'ATIVO') throw new DemoError(404, 'Imóvel não encontrado');
                if (i.anuncianteId === u.id) throw new DemoError(400, 'Você não pode agendar visita no seu próprio anúncio');
                if (lista.some((v) => v.imovelId === i.id && v.clienteId === u.id && andamento.includes(v.status))) throw new DemoError(409, 'Você já tem uma visita em andamento para este imóvel. Veja em Minhas visitas.');
                if (!livres(i.id).some((d) => d.horarios.includes(new Date(b.inicio).toISOString()))) throw new DemoError(409, 'Este horário não está mais disponível. Escolha outro.');
                const v = { id: this.nextId(), imovelId: i.id, clienteId: u.id, inicio: new Date(b.inicio).toISOString(), fim: new Date(new Date(b.inicio).getTime() + 3600_000).toISOString(), status: 'SOLICITADA' as StatusVisita, mensagem: (b.mensagem ?? '').trim() || null, resposta: null, propostoInicio: null, criadoEm: new Date().toISOString() };
                lista.push(v);
                this.salvarDb();
                return dto(v, 'cliente');
            }
            if ((r = url.match(/^\/app\/conta\/visitas\/(\d+)\/(aceitar|cancelar)$/))) {
                const v = lista.find((x) => x.id === +r![1] && x.clienteId === u.id);
                if (!v) throw new DemoError(404, 'Visita não encontrada');
                if (r[2] === 'aceitar') {
                    if (v.status !== 'NOVO_HORARIO' || !v.propostoInicio) throw new DemoError(409, 'Não há novo horário para aceitar');
                    v.inicio = v.propostoInicio;
                    v.fim = new Date(new Date(v.inicio).getTime() + 3600_000).toISOString();
                    v.propostoInicio = null;
                    v.status = 'CONFIRMADA';
                } else {
                    if (!andamento.includes(v.status)) throw new DemoError(409, 'Esta visita já foi encerrada');
                    v.status = 'CANCELADA';
                }
                this.salvarDb();
                return dto(v, 'cliente');
            }
        }
        if (url.startsWith('/app/corretor/visitas')) {
            const { u } = this.exigir('CORRETOR');
            const minhas = (v: (typeof lista)[number]) => imovel(v.imovelId)?.anuncianteId === u.id;
            if (url === '/app/corretor/visitas') return lista.filter(minhas).map((v) => dto(v, 'anunciante'));
            if ((r = url.match(/^\/app\/corretor\/visitas\/(\d+)\/(confirmar|recusar|propor|cancelar)$/))) {
                const v = lista.find((x) => x.id === +r![1] && minhas(x));
                if (!v) throw new DemoError(404, 'Visita não encontrada');
                const acao = r[2];
                if (acao === 'confirmar') {
                    if (v.status !== 'SOLICITADA') throw new DemoError(409, 'Só um pedido aguardando resposta pode ser confirmado');
                    v.status = 'CONFIRMADA';
                } else if (acao === 'recusar') {
                    if (v.status !== 'SOLICITADA') throw new DemoError(409, 'Só um pedido aguardando resposta pode ser recusado');
                    v.status = 'RECUSADA';
                    v.resposta = (b.mensagem ?? '').trim() || null;
                } else if (acao === 'propor') {
                    if (v.status !== 'SOLICITADA' && v.status !== 'CONFIRMADA') throw new DemoError(409, 'Esta visita não aceita outro horário');
                    v.propostoInicio = new Date(b.inicio).toISOString();
                    v.resposta = (b.mensagem ?? '').trim() || null;
                    v.status = 'NOVO_HORARIO';
                } else {
                    if (!andamento.includes(v.status)) throw new DemoError(409, 'Esta visita já foi encerrada');
                    v.status = 'CANCELADA';
                    v.resposta = (b.mensagem ?? '').trim() || null;
                }
                this.salvarDb();
                return dto(v, 'anunciante');
            }
        }
        throw new DemoError(404, 'Recurso não encontrado');
    }

    private conta(url: string, m: string, b: any): unknown {
        const { u } = this.exigir();
        let r: RegExpMatchArray | null;
        if (url === '/app/conta/perfil') {
            if (m === 'PUT') {
                const anunciante = u.papeis.includes('CORRETOR');
                const { tipoAnunciante, documento, ...resto } = b;
                const novo = { ...u, ...resto, perfilPublico: anunciante && !!b.perfilPublico };
                // documento em branco mantém o atual: o anunciante corrige, mas não apaga o CPF/CNPJ
                if (anunciante) Object.assign(novo, this.documentoAnunciante(u, tipoAnunciante, documento, true));
                // cliente: CPF opcional (em branco apaga)
                else novo.documento = this.cpfCliente(u.documento, documento);
                if (novo.perfilPublico) {
                    const faltando = pendenciasPerfilPublico({ ...novo, imobiliaria: novo.tipoAnunciante === 'IMOBILIARIA', nome: novo.nome ?? '', razaoSocial: novo.razaoSocial ?? '', creci: novo.creci ?? '', sobre: novo.sobre ?? '', cep: novo.cep ?? '', logradouro: novo.logradouro ?? '', numero: novo.numero ?? '', bairro: novo.bairro ?? '', cidade: novo.cidade ?? '', creciUf: novo.creciUf ?? null, uf: novo.uf ?? null, latitude: novo.latitude ?? null, longitude: novo.longitude ?? null, whatsapp: novo.whatsapp ?? null });
                    if (faltando.length) throw new DemoError(422, 'Para deixar o perfil público, complete: ' + faltando.join(', ').toLowerCase() + '.');
                }
                const antes = retratoConta(u);
                Object.assign(u, novo);
                this.auditarEdicao(u, u, antes);
                this.salvarDb();
            }
            return this.usuarioDto(u);
        }
        if (url === '/app/conta/exclusao') {
            // espelha SolicitacaoExclusaoService (no demo não há a tarefa das 03:00: o pedido só fica agendado)
            const cfg = this.db.config;
            const dias = cfg.diasEsperaExclusao ?? 7;
            const disponivel = cfg.autoExclusaoConta !== false && !u.papeis.includes('ADMIN');
            const lista = (this.db.exclusoes ??= []);
            const pendente = () => lista.find((e) => e.usuarioId === u.id && !e.canceladaEm);
            if (m === 'POST' && !pendente()) {
                if (!disponivel) throw new DemoError(u.papeis.includes('ADMIN') ? 400 : 403, u.papeis.includes('ADMIN') ? 'Contas de administrador não podem ser removidas por aqui. Peça a outro administrador.' : 'A remoção de conta pelo site está desligada. Fale com o suporte do site.');
                if (b.senha !== u.senha) throw new DemoError(400, 'Senha incorreta');
                const removerEm = dataDaRemocao(new Date(), dias);
                lista.push({ usuarioId: u.id, solicitadaEm: new Date().toISOString(), removerEm: removerEm.toISOString(), canceladaEm: null });
                this.auditar(u, u, 'EXCLUSAO_SOLICITADA', `Pediu a remoção da conta (agendada para ${removerEm.toLocaleDateString('pt-BR')})`);
                this.salvarDb();
            }
            if (m === 'DELETE') {
                const p = pendente();
                if (!p) throw new DemoError(404, 'Não há pedido de remoção da conta em andamento');
                p.canceladaEm = new Date().toISOString();
                this.auditar(u, u, 'EXCLUSAO_CANCELADA', 'Desistiu da remoção da conta');
                this.salvarDb();
            }
            const p = pendente();
            return { disponivel, diasEspera: dias, removerSePedirAgora: dataDaRemocao(new Date(), dias).toISOString(), solicitadaEm: p?.solicitadaEm ?? null, removerEm: p?.removerEm ?? null };
        }
        if (url === '/app/conta/senha') {
            if (b.senhaAtual !== u.senha) throw new DemoError(400, 'Senha atual incorreta');
            u.senha = b.novaSenha;
            this.auditar(u, u, 'SENHA_ALTERADA', 'Senha alterada pelo próprio usuário');
            this.salvarDb();
            return null;
        }
        if (url === '/app/conta/favoritos') {
            return this.db.favoritos
                .filter((f) => f.usuarioId === u.id)
                .map((f) => this.db.imoveis.find((i) => i.id === f.imovelId))
                .filter((i): i is DemoImovel => !!i)
                .map((i) => this.resumo(i));
        }
        if (url === '/app/conta/favoritos/ids') return this.db.favoritos.filter((f) => f.usuarioId === u.id).map((f) => f.imovelId);
        if ((r = url.match(/^\/app\/conta\/favoritos\/(\d+)$/))) {
            const id = +r[1];
            this.db.favoritos = this.db.favoritos.filter((f) => !(f.usuarioId === u.id && f.imovelId === id));
            if (m === 'POST') this.db.favoritos.unshift({ usuarioId: u.id, imovelId: id, criadoEm: new Date().toISOString() });
            this.salvarDb();
            return null;
        }
        if (url.startsWith('/app/conta/tokens')) {
            const sessaoAtual = this.sessao();
            if (sessaoAtual?.perfil !== 'CORRETOR' && sessaoAtual?.perfil !== 'ADMIN') throw new DemoError(403, 'Tokens de API são exclusivos para corretores e administradores');
        }
        // escopos: o que posso dar a um token de cada perfil (admin: só o que tem no painel), espelho de EscoposToken
        const podeDar = (perfil: Perfil) => escoposDisponiveis(perfil, permissoesEfetivas(gravadas(u)));
        const conferirEscopos = (perfil: Perfil, pedidos: Permissao[] | undefined): Permissao[] => {
            if (!pedidos?.length) throw new DemoError(400, 'Escolha pelo menos uma permissão para o token');
            const pode = new Set(podeDar(perfil));
            const sobram = pedidos.filter((x) => !pode.has(x)).sort();
            if (sobram.length) throw new DemoError(403, `Você não pode dar a este token: ${sobram.join(', ')}.`);
            return [...new Set(pedidos)];
        };
        const tokenDto = (t: DemoUsuarioToken) => {
            const { usuarioId, revogado, ...info } = t;
            const escopos = t.escopos ?? [...TODOS_ESCOPOS];
            const pode = new Set(podeDar(t.perfil));
            return { ...info, escopos, efetivos: escopos.filter((x) => pode.has(x)) };
        };
        if (url === '/app/conta/tokens/escopos') {
            const disp: Partial<Record<Perfil, Permissao[]>> = {};
            for (const perfil of ['CORRETOR', 'ADMIN'] as Perfil[]) if (permitidos(u.papeis).includes(perfil)) disp[perfil] = podeDar(perfil);
            return disp;
        }
        if ((r = url.match(/^\/app\/conta\/tokens\/(\d+)\/escopos$/))) {
            const t = this.db.tokens.find((x) => x.id === +r![1]);
            if (!t) throw new DemoError(404, 'Token não encontrado');
            if (t.usuarioId !== u.id) throw new DemoError(403, 'Token de outro usuário');
            if (t.revogado) throw new DemoError(422, 'Este token foi revogado.');
            const antes = t.escopos ?? [...TODOS_ESCOPOS];
            const novos = conferirEscopos(t.perfil, b.escopos);
            const adicionadas = novos.filter((x) => !antes.includes(x));
            const removidas = antes.filter((x) => !novos.includes(x));
            t.escopos = novos;
            if (adicionadas.length || removidas.length) this.auditar(u, u, 'TOKEN_ALTERADO', `Permissões do token "${t.nome}" alteradas`, { adicionadas, removidas });
            this.salvarDb();
            return tokenDto(t);
        }
        if (url === '/app/conta/tokens') {
            if (m === 'POST') {
                if (b.perfil === 'CLIENTE') throw new DemoError(403, 'Tokens de API são exclusivos para corretores e administradores');
                if (!permitidos(u.papeis).includes(b.perfil)) throw new DemoError(403, 'Você não possui esse perfil');
                const escopos = conferirEscopos(b.perfil, b.escopos);
                const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
                let token = 'imv_';
                for (let i = 0; i < 40; i++) token += chars[Math.floor(Math.random() * chars.length)];
                const t = {
                    id: this.nextId(),
                    usuarioId: u.id,
                    nome: b.nome,
                    prefixo: token.slice(0, 12),
                    perfil: b.perfil,
                    criadoEm: new Date().toISOString(),
                    expiraEm: b.validadeDias ? new Date(Date.now() + b.validadeDias * 86400000).toISOString() : null,
                    ultimoUso: null,
                    revogado: false,
                    escopos
                };
                this.db.tokens.push(t);
                this.auditar(u, u, 'TOKEN_CRIADO', `Token da API "${t.nome}" criado`, {
                    alteracoes: [
                        { campo: 'Nome', antes: null, depois: t.nome },
                        { campo: 'Perfil', antes: null, depois: t.perfil },
                        { campo: 'Prefixo', antes: null, depois: t.prefixo + '…' },
                        { campo: 'Validade', antes: null, depois: b.validadeDias ? `${b.validadeDias} dias` : 'Sem validade' }
                    ],
                    adicionadas: [...escopos].sort()
                });
                this.salvarDb();
                return { info: tokenDto(t), token };
            }
            return this.db.tokens.filter((t) => t.usuarioId === u.id && !t.revogado).map(tokenDto);
        }
        if ((r = url.match(/^\/app\/conta\/tokens\/(\d+)$/))) {
            const t = this.db.tokens.find((x) => x.id === +r![1] && x.usuarioId === u.id);
            if (t && !t.revogado) {
                t.revogado = true;
                this.auditar(u, u, 'TOKEN_REVOGADO', `Token da API "${t.nome}" revogado`);
            }
            this.salvarDb();
            return null;
        }
        throw new DemoError(404, 'Recurso não encontrado');
    }

    // ---------------------------------------------------------------- gestão

    private gestao(ctx: { u: DemoUsuario; perfil: Perfil }, rota: string, m: string, b: any, p: HttpParams): unknown {
        const admin = ctx.perfil === 'ADMIN';
        let r: RegExpMatchArray | null;
        const carregar = (id: number) => {
            const i = this.db.imoveis.find((x) => x.id === id);
            if (!i) throw new DemoError(404, 'Imóvel não encontrado');
            if (!admin && i.anuncianteId !== ctx.u.id) throw new DemoError(403, 'Você não pode alterar este anúncio');
            return i;
        };
        if (rota === 'imoveis' && m === 'GET') return this.buscar(this.filtro(p), null, admin ? undefined : ctx.u.id);
        if (rota === 'imoveis' && m === 'POST') {
            this.validar(b);
            const agora = new Date().toISOString();
            const i: DemoImovel = {
                ...this.normalizar(b),
                id: this.nextId(),
                status: !admin && this.db.config.moderarAnuncios ? 'PENDENTE' : 'ATIVO',
                destaque: false,
                visualizacoes: 0,
                anuncianteId: ctx.u.id,
                criadoEm: agora,
                atualizadoEm: agora
            };
            this.db.imoveis.unshift(i);
            this.salvarDb();
            return this.detalhe(i);
        }
        if ((r = rota.match(/^imoveis\/(\d+)\/relatorio$/))) {
            const i = carregar(+r[1]);
            if (!admin && this.db.config.relatorioAnuncio === false) throw new DemoError(403, 'O relatório de anúncios está desativado no momento');
            return this.relatorio(i, Number(p.get('dias') ?? 30));
        }
        if ((r = rota.match(/^imoveis\/(\d+)$/))) {
            const i = carregar(+r[1]);
            if (m === 'PUT') {
                this.validar(b);
                const anterior = i.preco;
                Object.assign(i, this.normalizar(b), { atualizadoEm: new Date().toISOString() });
                if (anterior !== i.preco) this.db.precos = [...(this.db.precos ?? []), { imovelId: i.id, anterior, novo: i.preco, em: new Date().toISOString() }];
                this.salvarDb();
            }
            if (m === 'DELETE') {
                this.db.imoveis = this.db.imoveis.filter((x) => x.id !== i.id);
                this.db.contatos = this.db.contatos.filter((x) => x.imovelId !== i.id);
                this.db.favoritos = this.db.favoritos.filter((x) => x.imovelId !== i.id);
                this.salvarDb();
                return null;
            }
            return this.detalhe(i);
        }
        if ((r = rota.match(/^imoveis\/(\d+)\/status$/))) {
            const i = carregar(+r[1]);
            if (admin) {
                i.status = b.status;
                if (b.destaque != null) i.destaque = b.destaque;
            } else {
                if (!['ATIVO', 'PAUSADO', 'CONCLUIDO'].includes(b.status)) throw new DemoError(403, 'Status não permitido');
                if (i.status === 'PENDENTE' || i.status === 'BLOQUEADO') throw new DemoError(409, 'Este anúncio depende de uma decisão da administração');
                i.status = b.status;
            }
            this.salvarDb();
            return this.detalhe(i);
        }
        if (rota === 'anuncios/estatisticas') {
            const lista = admin ? this.db.imoveis : this.db.imoveis.filter((i) => i.anuncianteId === ctx.u.id);
            const ids = new Set(lista.map((i) => i.id));
            return {
                total: lista.length,
                ativos: lista.filter((i) => i.status === 'ATIVO').length,
                pendentes: lista.filter((i) => i.status === 'PENDENTE').length,
                pausados: lista.filter((i) => i.status === 'PAUSADO').length,
                visualizacoes: lista.reduce((s, i) => s + i.visualizacoes, 0),
                contatosNaoLidos: this.db.contatos.filter((c) => ids.has(c.imovelId) && !c.lido).length
            };
        }
        if (rota === 'anuncios/painel') return this.painel(admin ? null : ctx.u.id, Number(p.get('dias') ?? 30));
        if (rota === 'contatos') {
            const meus = new Set(this.db.imoveis.filter((i) => admin || i.anuncianteId === ctx.u.id).map((i) => i.id));
            const etapa = this.db.config.etapasContatos === false ? null : p.get('etapa');
            const lista = this.db.contatos
                .filter((c) => meus.has(c.imovelId) && (!etapa || this.contatoDto(c).etapa === etapa))
                .sort((a, b) => b.criadoEm.localeCompare(a.criadoEm));
            const page = Number(p.get('page') ?? 0);
            const size = Number(p.get('size') ?? 20);
            return { content: lista.slice(page * size, page * size + size).map((c) => this.contatoDto(c)), page, size, totalElements: lista.length, totalPages: Math.ceil(lista.length / size) };
        }
        if (rota === 'contatos/etapas') {
            const meus = new Set(this.db.imoveis.filter((i) => admin || i.anuncianteId === ctx.u.id).map((i) => i.id));
            const total = Object.fromEntries(['NOVO', 'EM_ATENDIMENTO', 'VISITA_MARCADA', 'PROPOSTA', 'FECHADO', 'PERDIDO'].map((e) => [e, 0]));
            this.db.contatos.filter((c) => meus.has(c.imovelId)).forEach((c) => total[this.contatoDto(c).etapa]++);
            return total;
        }
        if ((r = rota.match(/^contatos\/(\d+)\/etapa$/)) && m === 'PATCH') {
            if (this.db.config.etapasContatos === false) throw new DemoError(403, 'As etapas dos contatos estão desativadas no momento');
            const c = this.db.contatos.find((x) => x.id === +r![1]);
            if (!c) throw new DemoError(404, 'Contato não encontrado');
            const i = this.db.imoveis.find((x) => x.id === c.imovelId);
            if (!admin && i?.anuncianteId !== ctx.u.id) throw new DemoError(403, 'Contato de outro anunciante');
            if (this.contatoDto(c).etapa !== b.etapa) c.etapaEm = new Date().toISOString();
            c.etapa = b.etapa;
            c.anotacoes = (b.anotacoes ?? '').trim() || null;
            if (b.etapa !== 'NOVO') c.lido = true;
            this.salvarDb();
            return this.contatoDto(c);
        }
        if ((r = rota.match(/^contatos\/(\d+)$/))) {
            const c = this.db.contatos.find((x) => x.id === +r![1]);
            if (!c) throw new DemoError(404, 'Contato não encontrado');
            const i = this.db.imoveis.find((x) => x.id === c.imovelId);
            if (!admin && i?.anuncianteId !== ctx.u.id) throw new DemoError(403, 'Contato de outro anunciante');
            c.lido = p.get('lido') !== 'false';
            this.salvarDb();
            return this.contatoDto(c);
        }
        throw new DemoError(404, 'Recurso não encontrado');
    }

    /** Gráficos do painel (espelha PainelService do backend). Sem histórico real, simula uma base estável por anúncio. */
    /** Espelha PainelService.relatorio: um anúncio no período, comparado com os outros ativos do anunciante. */
    private relatorio(imovel: DemoImovel, diasPedidos: number): RelatorioAnuncio {
        const dias = periodoValido(diasPedidos);
        const visitasDe = (i: DemoImovel) => (dia: string) => {
            const n = Number(dia.replaceAll('-', '')) % 97;
            const base = i.status === 'ATIVO' ? Math.round((i.visualizacoes / 90) * (0.5 + ((i.id * 31 + n * 17) % 10) / 10)) : 0;
            return base + (this.db.visitasDiarias?.[`${i.id}|${dia}`] ?? 0);
        };
        const contatosDe = (i: DemoImovel) => (dia: string) => this.db.contatos.filter((c) => c.imovelId === i.id && diaIso(new Date(c.criadoEm)) === dia).length;
        const favoritosDe = (dia: string) => this.db.favoritos.filter((f) => f.imovelId === imovel.id && diaIso(new Date(f.criadoEm)) === dia).length;
        const soma = (s: PontoDia[]) => s.reduce((t, p) => t + p.total, 0);
        const visitasPorDia = serieDias(dias, visitasDe(imovel));
        const contatosPorDia = serieDias(dias, contatosDe(imovel));
        const favoritosPorDia = serieDias(dias, favoritosDe);
        const outros = this.db.imoveis.filter((i) => i.anuncianteId === imovel.anuncianteId && i.id !== imovel.id && i.status === 'ATIVO');
        const media = (f: (i: DemoImovel) => (dia: string) => number) => outros.reduce((t, i) => t + soma(serieDias(dias, f(i))), 0) / outros.length;
        const criado = new Date(imovel.criadoEm);
        const inicioPeriodo = new Date(new Date().setHours(0, 0, 0, 0) - (dias - 1) * 86400000).toISOString();
        const contatosPeriodo = this.db.contatos.filter((c) => c.imovelId === imovel.id && c.criadoEm >= inicioPeriodo);
        const agendamentos = (this.db.visitas ?? []).filter((v) => v.imovelId === imovel.id && v.criadoEm >= inicioPeriodo);
        return {
            periodo: dias,
            anuncio: { id: imovel.id, codigo: 'IM-' + String(imovel.id).padStart(6, '0'), titulo: imovel.titulo, status: imovel.status, preco: imovel.preco, criadoEm: imovel.criadoEm, diasNoAr: Math.max(0, Math.floor((Date.now() - criado.getTime()) / 86400000)), visualizacoesTotal: imovel.visualizacoes, favoritosAtuais: this.db.favoritos.filter((f) => f.imovelId === imovel.id).length },
            resumo: {
                visitas: soma(visitasPorDia),
                visitasAnterior: soma(serieDias(dias, visitasDe(imovel), dias)),
                contatos: soma(contatosPorDia),
                contatosAnterior: soma(serieDias(dias, contatosDe(imovel), dias)),
                favoritos: soma(favoritosPorDia),
                favoritosAnterior: soma(serieDias(dias, favoritosDe, dias))
            },
            comparacao: outros.length ? { mediaVisitas: media(visitasDe), mediaContatos: media(contatosDe), anuncios: outros.length } : null,
            visitasPorDia,
            contatosPorDia,
            favoritosPorDia,
            precos: (this.db.precos ?? []).filter((x) => x.imovelId === imovel.id).sort((a, b) => b.em.localeCompare(a.em)).map((x) => ({ em: x.em, anterior: x.anterior, novo: x.novo })),
            funil: {
                visitas: soma(visitasPorDia),
                favoritos: soma(favoritosPorDia),
                contatos: soma(contatosPorDia),
                agendamentos: agendamentos.length,
                agendamentosConfirmados: agendamentos.filter((v) => v.status === 'CONFIRMADA').length,
                etapas: Object.fromEntries(ETAPAS_CONTATO.map((e) => [e.value, contatosPeriodo.filter((c) => (c.etapa ?? (c.lido ? 'EM_ATENDIMENTO' : 'NOVO')) === e.value).length])) as Record<EtapaContato, number>
            },
            mercado: this.mercado(imovel, (i) => soma(serieDias(dias, visitasDe(i)))),
            qualidade: qualidadeAnuncio(imovel),
            clientesLogados: (this.db.vistos ?? []).filter((v) => v.imovelId === imovel.id && v.em >= inicioPeriodo).length
        };
    }

    /** Espelha PainelService.mercado: parecidos no bairro (ou na cidade, se o bairro tiver menos de 3) e os mais parecidos. */
    private mercado(imovel: DemoImovel, visitasNoPeriodo: (i: DemoImovel) => number): MercadoAnuncio | null {
        const mesmaCidade = this.db.imoveis.filter((i) => i.status === 'ATIVO' && i.id !== imovel.id && i.tipo === imovel.tipo && i.finalidade === imovel.finalidade && i.uf === imovel.uf && i.cidade.toLowerCase() === imovel.cidade.toLowerCase());
        const noBairro = mesmaCidade.filter((i) => i.bairro.toLowerCase() === imovel.bairro.toLowerCase());
        const porBairro = noBairro.length >= 3;
        const base = porBairro ? noBairro : mesmaCidade;
        if (!base.length) return null;
        const precos = base.map((i) => i.preco);
        const m2 = base.filter((i) => (i.areaUtil ?? 0) > 0).map((i) => i.preco / i.areaUtil!);
        const area = imovel.areaUtil && imovel.areaUtil > 0 ? imovel.areaUtil : null;
        const parecidos = mesmaCidade
            .map((i) => parecido(imovel, i))
            .sort((a, b) => a.distancia - b.distancia || b.item.id - a.item.id)
            .slice(0, 8)
            .map((p) => p.item);
        const m2Parecidos = parecidos.filter((p) => p.precoM2 != null).map((p) => p.precoM2!);
        const m2Medio = m2Parecidos.length ? arred(media(m2Parecidos)) : null;
        return {
            escopo: porBairro ? 'BAIRRO' : 'CIDADE',
            regiao: porBairro ? `${imovel.bairro}, ${imovel.cidade}` : `${imovel.cidade}/${imovel.uf}`,
            anuncios: base.length,
            precoMediano: arred(mediana(precos)),
            precoMinimo: Math.min(...precos),
            precoMaximo: Math.max(...precos),
            precoM2Mediano: m2.length ? arred(mediana(m2)) : null,
            precoM2: area ? arred(imovel.preco / area) : null,
            maisBaratos: base.filter((i) => i.preco < imovel.preco).length,
            mediaVisitas: base.reduce((t, i) => t + visitasNoPeriodo(i), 0) / base.length,
            parecidos,
            precoMedioParecidos: parecidos.length ? arred(media(parecidos.map((p) => p.preco))) : null,
            precoM2MedioParecidos: m2Medio,
            valorEstimado: area && m2Medio != null ? Math.round(area * m2Medio) : null
        };
    }

    private painel(anuncianteId: number | null, diasPedidos: number): PainelAnuncios {
        const dias = periodoValido(diasPedidos);
        const lista = this.db.imoveis.filter((i) => anuncianteId == null || i.anuncianteId === anuncianteId);
        const ids = new Set(lista.map((i) => i.id));
        const contatos = this.db.contatos.filter((c) => ids.has(c.imovelId));
        const visitasDoDia = (dia: string) => {
            const n = Number(dia.replaceAll('-', '')) % 97;
            return lista.reduce((s, i) => {
                const base = i.status === 'ATIVO' ? Math.round((i.visualizacoes / 90) * (0.5 + ((i.id * 31 + n * 17) % 10) / 10)) : 0;
                return s + base + (this.db.visitasDiarias?.[`${i.id}|${dia}`] ?? 0);
            }, 0);
        };
        const contatosDoDia = (dia: string) => contatos.filter((c) => diaIso(new Date(c.criadoEm)) === dia).length;
        const visitasPorDia = serieDias(dias, visitasDoDia);
        const contatosPorDia = serieDias(dias, contatosDoDia);
        const soma = (s: PontoDia[]) => s.reduce((t, x) => t + x.total, 0);
        const agrupar = (chave: (i: DemoImovel) => string, valor: (i: DemoImovel) => number, limite = 8): FatiaPainel[] => {
            const mapa = new Map<string, number>();
            lista.forEach((i) => mapa.set(chave(i), (mapa.get(chave(i)) ?? 0) + valor(i)));
            return [...mapa].map(([rotulo, total]) => ({ rotulo, total })).sort((a, b) => b.total - a.total).slice(0, limite);
        };
        const finalidade = (i: DemoImovel) => ({ VENDA: 'Venda', ALUGUEL: 'Aluguel', TEMPORADA: 'Temporada' })[i.finalidade] ?? i.finalidade;
        const nome = (id: number) => this.db.usuarios.find((u) => u.id === id)?.nome ?? `Anunciante #${id}`;
        return {
            dias,
            resumo: {
                visitas: soma(visitasPorDia),
                visitasAnterior: soma(serieDias(dias, visitasDoDia, dias)),
                contatos: soma(contatosPorDia),
                contatosAnterior: soma(serieDias(dias, contatosDoDia, dias)),
                favoritos: this.db.favoritos.filter((f) => ids.has(f.imovelId)).length,
                visitasAcumuladas: lista.reduce((s, i) => s + i.visualizacoes, 0),
                anunciosAtivos: lista.filter((i) => i.status === 'ATIVO').length
            },
            visitasPorDia,
            contatosPorDia,
            anunciosNovosPorDia: serieDias(dias, (dia) => lista.filter((i) => diaIso(new Date(i.criadoEm)) === dia).length),
            visitasPorCidade: agrupar((i) => `${i.cidade}/${i.uf}`, (i) => i.visualizacoes),
            visitasPorBairro: agrupar((i) => `${i.bairro} (${i.cidade})`, (i) => i.visualizacoes),
            visitasPorTipo: agrupar((i) => tipoLabel(i.tipo), (i) => i.visualizacoes, 20),
            visitasPorFinalidade: agrupar(finalidade, (i) => i.visualizacoes),
            anunciosPorFinalidade: agrupar(finalidade, () => 1),
            visitasPorAnunciante: anuncianteId == null ? agrupar((i) => nome(i.anuncianteId), (i) => i.visualizacoes) : [],
            maisVistos: [...lista]
                .sort((a, b) => b.visualizacoes - a.visualizacoes)
                .slice(0, 8)
                .map((i) => ({
                    id: i.id,
                    codigo: `IM-${String(i.id).padStart(6, '0')}`,
                    titulo: i.titulo,
                    bairro: i.bairro,
                    cidade: i.cidade,
                    status: i.status,
                    visualizacoes: i.visualizacoes,
                    contatos: contatos.filter((c) => c.imovelId === i.id).length,
                    favoritos: this.db.favoritos.filter((f) => f.imovelId === i.id).length
                }))
        };
    }

    // ------------------------------------------------------------ documentos

    private docs() {
        return new DocumentosDemo(
            this.db,
            () => this.salvarDb(),
            (status, mensagem) => {
                throw new DemoError(status, mensagem);
            },
            () => this.nextId()
        );
    }

    // ------------------------------------------------------------ financeiras

    private financeirasDb(): Financeira[] {
        return (this.db.financeiras ??= financeirasDemo());
    }

    /** Espelha FinanceiraService.doAnuncio: só venda com financiamento, financeiras ativas (todas ou as escolhidas). */
    private financeirasDoAnuncio(i: DemoImovel): Financeira[] {
        if (!i.aceitaFinanciamento || i.finalidade !== 'VENDA' || this.db.config.simulacaoFinanciamento === false) return [];
        const todas = i.financeirasTodas ?? true;
        return this.financeirasDb()
            .filter((f) => f.ativo && (todas || (i.financeirasIds ?? []).includes(f.id)))
            .sort((a, b) => a.nome.localeCompare(b.nome));
    }

    private financeirasAdmin(url: string, m: string, b: any): unknown {
        const lista = this.financeirasDb();
        const r = url.match(/\/(\d+)$/);
        if (m === 'GET') return [...lista].sort((a, c) => a.nome.localeCompare(c.nome));
        if (m === 'POST' || m === 'PUT') {
            if (!b.nome || b.taxaJurosAnual == null || !b.prazoMaximoMeses) throw new DemoError(400, 'Informe nome, juros e prazo');
            if (b.valorMinimoImovel != null && b.valorMaximoImovel != null && b.valorMinimoImovel > b.valorMaximoImovel) throw new DemoError(400, 'O valor mínimo do imóvel não pode ser maior que o máximo');
            if (m === 'POST') {
                const f: Financeira = { ...b, id: this.nextId(), nome: String(b.nome).trim() };
                lista.push(f);
                this.salvarDb();
                return f;
            }
            const f = lista.find((x) => x.id === +(r?.[1] ?? 0));
            if (!f) throw new DemoError(404, 'Financeira não encontrada');
            Object.assign(f, b, { id: f.id, nome: String(b.nome).trim() });
            this.salvarDb();
            return f;
        }
        if (m === 'DELETE' && r) {
            this.db.financeiras = lista.filter((x) => x.id !== +r[1]);
            this.db.imoveis.forEach((i) => (i.financeirasIds = (i.financeirasIds ?? []).filter((id) => id !== +r[1])));
            this.salvarDb();
            return null;
        }
        throw new DemoError(404, 'Recurso não encontrado');
    }

    // ------------------------------------------------------------ painel do cliente

    private quedas(usuarioId: number): QuedaPreco[] {
        if (this.db.config.alertaQuedaPreco === false) return [];
        return this.db.favoritos
            .filter((f) => f.usuarioId === usuarioId)
            .flatMap((f) => {
                const i = this.db.imoveis.find((x) => x.id === f.imovelId);
                const hist = (this.db.precos ?? []).filter((p) => p.imovelId === f.imovelId && p.em >= f.criadoEm);
                if (!i || !hist.length) return [];
                const anterior = Math.max(...hist.map((h) => h.anterior));
                if (anterior <= i.preco) return [];
                const alteradoEm = hist.map((h) => h.em).sort().at(-1)!;
                return [{ imovelId: i.id, titulo: i.titulo, precoAnterior: anterior, precoAtual: i.preco, percentual: Math.round(((anterior - i.preco) / anterior) * 1000) / 10, alteradoEm }];
            })
            .sort((a, b) => b.alteradoEm.localeCompare(a.alteradoEm));
    }

    /** Espelha ContaPainelService.painel (recomendações por cidade/bairro/tipo/preço dos favoritos e vistos). */
    private painelCliente(usuarioId: number): ClientePainel {
        const ativos = this.db.imoveis.filter((i) => i.status === 'ATIVO');
        const favs = this.db.favoritos.filter((f) => f.usuarioId === usuarioId);
        const favIds = new Set(favs.map((f) => f.imovelId));
        const enviados = this.db.contatos.filter((c) => c.usuarioId === usuarioId);
        const porId = (id: number) => this.db.imoveis.find((i) => i.id === id);
        const vistos = (this.db.vistos ?? []).filter((v) => v.usuarioId === usuarioId).sort((a, b) => b.em.localeCompare(a.em));
        const pref = [...favs.map((f) => porId(f.imovelId)), ...vistos.map((v) => porId(v.imovelId))].filter((i): i is DemoImovel => !!i);

        const hoje = new Date();
        const atividade = Array.from({ length: 12 }, (_, k) => {
            const d = new Date(hoje.getFullYear(), hoje.getMonth() - 11 + k, 1);
            const mes = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
            const doMes = (iso: string) => diaIso(new Date(iso)).startsWith(mes);
            return { mes, favoritos: favs.filter((f) => doMes(f.criadoEm)).length, contatos: enviados.filter((c) => doMes(c.criadoEm)).length };
        });

        const precos = pref.map((i) => i.preco);
        const [pmin, pmax] = precos.length ? [Math.min(...precos) * 0.7, Math.max(...precos) * 1.3] : [0, 0];
        const nota = (c: DemoImovel) => pref.filter((p) => p.bairro === c.bairro && p.cidade === c.cidade).length * 3 + pref.filter((p) => p.tipo === c.tipo).length + (c.preco >= pmin && c.preco <= pmax ? 2 : 0);
        const recomendados = ativos
            .filter((c) => !favIds.has(c.id) && pref.some((p) => p.finalidade === c.finalidade && p.cidade === c.cidade))
            .sort((a, b) => nota(b) - nota(a) || Number(b.destaque) - Number(a.destaque) || b.criadoEm.localeCompare(a.criadoEm))
            .slice(0, 6);

        const contagem = new Map<string, number>();
        favs.forEach((f) => {
            const i = porId(f.imovelId);
            if (i) contagem.set(`${i.bairro}|${i.cidade}`, (contagem.get(`${i.bairro}|${i.cidade}`) ?? 0) + 1);
        });
        const bairros = [...contagem].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k]) => k.split('|'));
        const semana = new Date(Date.now() - 7 * 86400000).toISOString();
        const novidades = ativos.filter((i) => !favIds.has(i.id) && i.criadoEm >= semana && bairros.some(([b, c]) => i.bairro === b && i.cidade === c)).slice(0, 6);

        return {
            contatosEnviados: enviados.length,
            contatosVistos: enviados.filter((c) => c.lido).length,
            atividade,
            contatosRecentes: [...enviados]
                .sort((a, b) => b.criadoEm.localeCompare(a.criadoEm))
                .slice(0, 5)
                .flatMap((c) => {
                    const i = porId(c.imovelId);
                    return i ? [{ id: c.id, imovelId: i.id, imovelCodigo: 'IM-' + String(i.id).padStart(6, '0'), imovelTitulo: i.titulo, bairro: i.bairro, cidade: i.cidade, imovelStatus: i.status, mensagem: c.mensagem, visto: c.lido, criadoEm: c.criadoEm, fotoCapa: i.fotos[0]?.url ?? null }] : [];
                }),
            vistosRecentes: this.db.config.vistosRecentes === false ? [] : vistos.map((v) => porId(v.imovelId)).filter((i): i is DemoImovel => !!i && i.status === 'ATIVO').slice(0, 8).map((i) => this.resumo(i)),
            recomendados: recomendados.map((i) => this.resumo(i)),
            novidades: { bairros: bairros.map(([b, c]) => `${b} (${c})`), imoveis: novidades.map((i) => this.resumo(i)) },
            quedasPreco: this.quedas(usuarioId),
            financiamentos: favs
                .map((f) => porId(f.imovelId))
                .filter((i): i is DemoImovel => !!i && i.status === 'ATIVO')
                .map((i) => ({ imovel: this.resumo(i), financeiras: this.financeirasDoAnuncio(i) }))
                .filter((f) => f.financeiras.length > 0)
                .slice(0, 6)
        };
    }

    private condicoesDaFinalidade(b: any) {
        const venda = b.finalidade === 'VENDA';
        const aluguel = b.finalidade === 'ALUGUEL';
        const temporada = b.finalidade === 'TEMPORADA';
        const permitidas = new Set((CONDICOES[b.finalidade as Finalidade] ?? []).flatMap((g) => g.itens.map((i) => i.codigo)));
        const financia = venda && !!b.aceitaFinanciamento;
        return {
            aceitaFinanciamento: financia,
            aceitaFgts: venda && !!b.aceitaFgts,
            aceitaPermuta: venda && !!b.aceitaPermuta,
            escrituraRegistrada: venda && !!b.escrituraRegistrada,
            quitado: venda && !!b.quitado,
            condicoes: ((b.condicoes ?? []) as CondicaoAnuncio[]).filter((c) => permitidas.has(c)),
            contratoMinimoMeses: aluguel ? (b.contratoMinimoMeses ?? null) : null,
            noitesMinimas: temporada ? (b.noitesMinimas ?? null) : null,
            hospedesMaximo: temporada ? (b.hospedesMaximo ?? null) : null,
            taxaLimpeza: temporada ? (b.taxaLimpeza ?? null) : null,
            horarioCheckin: temporada ? b.horarioCheckin || null : null,
            horarioCheckout: temporada ? b.horarioCheckout || null : null,
            financeirasTodas: financia && !!b.financeirasTodas,
            financeirasIds: financia && !b.financeirasTodas ? ((b.financeiras ?? []) as number[]) : []
        };
    }

    private validar(b: any) {
        if (!b.titulo || !b.finalidade || !b.tipo || b.preco == null || !b.uf || !b.cidade || !b.bairro) {
            throw new DemoError(400, 'Preencha título, finalidade, tipo, preço, UF, cidade e bairro');
        }
    }

    private normalizar(b: any) {
        return {
            titulo: String(b.titulo).trim(),
            descricao: b.descricao ?? null,
            finalidade: b.finalidade,
            tipo: b.tipo,
            preco: Number(b.preco),
            condominio: b.condominio ?? null,
            iptu: b.iptu ?? null,
            areaUtil: b.areaUtil ?? null,
            areaTotal: b.areaTotal ?? null,
            quartos: b.quartos ?? null,
            suites: b.suites ?? null,
            banheiros: b.banheiros ?? null,
            vagas: b.vagas ?? null,
            uf: String(b.uf).toUpperCase(),
            cidade: String(b.cidade).trim(),
            bairro: String(b.bairro).trim(),
            endereco: b.endereco ?? null,
            numero: b.numero ?? null,
            cep: b.cep ?? null,
            latitude: b.latitude ?? null,
            longitude: b.longitude ?? null,
            lancamento: !!b.lancamento,
            // como no backend: itens de venda só em venda; condições e campos só da finalidade escolhida
            ...this.condicoesDaFinalidade(b),
            fotos: (b.fotos ?? []).filter((x: { url?: string }) => !!x?.url).map((x: { url: string; origem?: OrigemFoto }) => ({ url: x.url, origem: ORIGENS_FOTO.some((o) => o.value === x.origem) ? x.origem! : 'NAO_INFORMADO' })),
            caracteristicas: (b.caracteristicas ?? []).filter((x: string) => !!x)
        };
    }

    // ------------------------------------------------------------------ admin

    private admin(url: string, m: string, b: any, p: HttpParams): unknown {
        const atual = this.exigir('ADMIN').u;
        let r: RegExpMatchArray | null;
        if (url === '/app/admin/configuracao') {
            if (m === 'PUT') {
                if (!b.nomeApp) throw new DemoError(400, 'Informe o nome do app');
                // como no backend: topos nulo = mantém o que está salvo
                const { topos, ...resto } = b;
                this.db.config = { ...this.db.config, ...resto, ...(topos != null ? { topos } : {}) };
                this.salvarDb();
            }
            return this.db.config;
        }
        if (url === '/app/admin/dashboard') {
            const us = this.db.usuarios;
            return {
                usuarios: us.length,
                // por tipo de conta, como no backend: o administrador conta só como administrador
                clientes: us.filter((u) => tipoConta(u.papeis) === 'CLIENTE').length,
                corretores: us.filter((u) => tipoConta(u.papeis) === 'ANUNCIANTE').length,
                administradores: us.filter((u) => tipoConta(u.papeis) === 'ADMIN').length,
                anuncios: this.gestao({ u: atual, perfil: 'ADMIN' }, 'anuncios/estatisticas', 'GET', {}, p),
                cadastrosPorDia: serieDias(periodoValido(Number(p.get('dias') ?? 30)), (dia) => us.filter((u) => diaIso(new Date(u.criadoEm)) === dia).length)
            };
        }
        if (url === '/app/admin/usuarios' && m === 'GET') {
            const q = (p.get('q') ?? '').toLowerCase();
            const papel = p.get('papel') as Perfil | null;
            const tipo = p.get('tipo') as TipoConta | null;
            for (const t of tipo ? [tipo] : (['CLIENTE', 'ANUNCIANTE', 'ADMIN'] as TipoConta[])) this.exigirPessoa(t, 'LIST');
            const lista = this.db.usuarios
                .filter((u) => (!q || u.nome.toLowerCase().includes(q) || u.email.includes(q)) && (tipo ? tipoConta(u.papeis) === tipo : !papel || u.papeis.includes(papel)))
                .sort((a, b) => a.nome.localeCompare(b.nome));
            const page = Number(p.get('page') ?? 0);
            const size = Number(p.get('size') ?? 20);
            return { content: lista.slice(page * size, page * size + size).map((u) => this.usuarioDto(u)), page, size, totalElements: lista.length, totalPages: Math.ceil(lista.length / size) };
        }
        if (url === '/app/admin/usuarios' && m === 'POST') {
            const email = String(b.email ?? '')
                .trim()
                .toLowerCase();
            this.exigirPessoa(tipoConta(b.papeis ?? []), 'CREATE');
            if (!b.nome || !email || !b.senha) throw new DemoError(400, 'Informe nome, e-mail e senha inicial');
            if (this.db.usuarios.some((u) => u.email === email)) throw new DemoError(409, 'Já existe uma conta com este e-mail');
            // anunciante: CPF/CNPJ conforme o tipo; cliente: CPF opcional; admin: sem documento
            const doc = b.papeis?.includes('CORRETOR')
                ? this.documentoAnunciante({ documento: null, tipoAnunciante: null }, b.tipoAnunciante, b.documento, false)
                : { documento: this.cpfCliente(null, b.documento), tipoAnunciante: null };
            const u: DemoUsuario = {
                id: this.nextId(),
                nome: b.nome,
                email,
                senha: b.senha,
                telefone: b.telefone ?? null,
                creci: b.creci ?? null,
                ...doc,
                fotoUrl: null,
                ativo: b.ativo !== false,
                papeis: papeisDoAdmin(b.papeis),
                // conta nova nasce sem permissões: quem tem ADMINS_PERMISSIONS concede depois
                ...(b.papeis?.includes('ADMIN') ? { permissoes: [] } : {}),
                ultimoAcesso: null,
                criadoEm: new Date().toISOString()
            };
            this.aplicarAdicionais(u, b.adicionais);
            this.db.usuarios.push(u);
            this.auditar(u, atual, 'CRIACAO', `Conta de ${retratoConta(u)['Tipo de conta']!.toLowerCase()} criada pela administração`);
            this.salvarDb();
            return this.usuarioDto(u);
        }
        // exclusão definitiva (LGPD): a conta e tudo o que é dela
        if ((r = url.match(/^\/app\/admin\/usuarios\/(\d+)\/definitivo$/)) && m === 'DELETE') {
            const id = +r[1];
            if (id === atual.id) throw new DemoError(400, 'Você não pode excluir a própria conta');
            const alvo = this.db.usuarios.find((u) => u.id === id);
            if (!alvo) throw new DemoError(404, 'Usuário não encontrado');
            this.exigirPessoa(tipoConta(alvo.papeis), 'DELETE');
            this.exigirSobre(alvo);
            this.garantirOutroAdministrador(alvo);
            const anuncios = new Set(this.db.imoveis.filter((i) => i.anuncianteId === id).map((i) => i.id));
            this.db.imoveis = this.db.imoveis.filter((i) => !anuncios.has(i.id));
            this.db.contatos = this.db.contatos.filter((c) => !anuncios.has(c.imovelId) && c.usuarioId !== id);
            this.db.favoritos = this.db.favoritos.filter((f) => !anuncios.has(f.imovelId) && f.usuarioId !== id);
            this.db.tokens = this.db.tokens.filter((t) => t.usuarioId !== id);
            this.db.vistos = (this.db.vistos ?? []).filter((v) => !anuncios.has(v.imovelId) && v.usuarioId !== id);
            this.db.precos = (this.db.precos ?? []).filter((p) => !anuncios.has(p.imovelId));
            this.db.documentoAceites = (this.db.documentoAceites ?? []).filter((a) => a.usuarioId !== id);
            this.db.exclusoes = (this.db.exclusoes ?? []).filter((e) => e.usuarioId !== id);
            this.db.visitas = (this.db.visitas ?? []).filter((v) => v.clienteId !== id && !anuncios.has(v.imovelId));
            this.db.usuarios = this.db.usuarios.filter((u) => u.id !== id);
            this.salvarDb();
            return null;
        }
        // histórico da conta (auditoria), paginado e com filtro por evento
        if ((r = url.match(/^\/app\/admin\/usuarios\/(\d+)\/historico$/))) {
            const u = this.db.usuarios.find((x) => x.id === +r![1]);
            if (!u) throw new DemoError(404, 'Usuário não encontrado');
            this.exigirPessoa(tipoConta(u.papeis), 'LIST');
            const evento = p.get('evento');
            const lista = this.auditoriaDb()
                .filter((h) => h.usuarioId === u.id && (!evento || h.evento === evento))
                .sort((a, c) => c.em.localeCompare(a.em) || c.id - a.id);
            const page = Number(p.get('page') ?? 0);
            const size = Math.min(Number(p.get('size') ?? 20), 100);

            return { content: lista.slice(page * size, page * size + size).map(({ usuarioId, ...h }) => h), page, size, totalElements: lista.length, totalPages: Math.ceil(lista.length / size) };
        }
        // permissões de um administrador (ninguém altera as próprias; só se dá ou tira o que se tem)
        if ((r = url.match(/^\/app\/admin\/usuarios\/(\d+)\/permissoes$/))) {
            const u = this.db.usuarios.find((x) => x.id === +r![1]);
            if (!u) throw new DemoError(404, 'Usuário não encontrado');
            const minhas = this.minhasPermissoes();
            if (!minhas.has('ADMINS_PERMISSIONS')) throw new DemoError(403, 'Você não tem permissão para alterar permissões de administradores.');
            if (u.id === atual.id) throw new DemoError(403, 'Você não pode alterar as próprias permissões. Peça a outro administrador.');
            if (!u.papeis.includes('ADMIN')) throw new DemoError(422, 'Só contas de administrador têm permissões.');
            this.exigirSobre(u);
            const antes = normalizarPermissoes(gravadas(u));
            const depois = normalizarPermissoes((b.permissoes ?? []) as Permissao[]);
            const entram = depois.filter((x) => !antes.includes(x));
            const saem = antes.filter((x) => !depois.includes(x));
            if ([...entram, ...saem].some((x) => !minhas.has(x))) throw new DemoError(403, 'Você só pode conceder ou retirar permissões que você também tem.');
            if (!entram.length && !saem.length) return this.usuarioDto(u);
            if (saem.includes('ADMINISTRADOR') && !depois.includes('ADMINISTRADOR')) this.garantirOutroAdministrador(u);
            this.registrarHistorico(u, atual, entram, saem);
            u.permissoes = depois;
            this.salvarDb();
            return this.usuarioDto(u);
        }
        if ((r = url.match(/^\/app\/admin\/usuarios\/(\d+)$/))) {
            const u = this.db.usuarios.find((x) => x.id === +r![1]);
            if (!u) throw new DemoError(404, 'Usuário não encontrado');
            const tipoAtual = tipoConta(u.papeis);
            if (m === 'GET') this.exigirPessoa(tipoAtual, 'LIST');
            if (m === 'DELETE') {
                if (u.id === atual.id) throw new DemoError(400, 'Você não pode excluir a própria conta');
                this.exigirPessoa(tipoAtual, 'DISABLE');
                this.exigirSobre(u);
                this.garantirOutroAdministrador(u);
                if (u.ativo) {
                    u.ativo = false;
                    this.auditar(u, atual, 'DESATIVACAO', 'Conta desativada pela administração');
                }
            } else if (m === 'PUT') {
                // cada parte com a sua permissão: dados (UPDATE), senha (PASS) e situação (DISABLE)
                const tipoNovo = tipoConta(b.papeis ?? []);
                if (tipoNovo !== tipoAtual || this.mudaDados(u, b)) {
                    this.exigirPessoa(tipoAtual, 'UPDATE');
                    if (tipoNovo !== tipoAtual) this.exigirPessoa(tipoNovo, 'UPDATE');
                } else {
                    this.exigirPessoa(tipoAtual, 'LIST');
                }
                if (b.senha) this.exigirPessoa(tipoAtual, 'PASS');
                if (!!b.ativo !== u.ativo) this.exigirPessoa(tipoAtual, 'DISABLE');
                this.exigirSobre(u);
                const deixaDeSerAdmin = tipoAtual === 'ADMIN' && tipoNovo !== 'ADMIN';
                if (deixaDeSerAdmin && !this.minhasPermissoes().has('ADMINS_PERMISSIONS')) throw new DemoError(403, 'Você não tem permissão para retirar o acesso de um administrador.');
                if (u.id === atual.id && (!b.papeis?.includes('ADMIN') || !b.ativo)) throw new DemoError(400, 'Você não pode remover o próprio acesso de administrador');
                if (deixaDeSerAdmin || !b.ativo) this.garantirOutroAdministrador(u);
                const antes = retratoConta(u);
                const estavaAtivo = u.ativo;
                const permissoesAntes = gravadas(u);
                this.aplicarAdicionais(u, b.adicionais);
                Object.assign(u, {
                    nome: b.nome,
                    email: String(b.email).trim().toLowerCase(),
                    telefone: b.telefone ?? null,
                    creci: b.creci ?? null,
                    ativo: !!b.ativo,
                    papeis: papeisDoAdmin(b.papeis),
                    ...(b.papeis?.includes('CORRETOR') ? this.documentoAnunciante(u, b.tipoAnunciante, b.documento, false) : { documento: this.cpfCliente(u.documento, b.documento) })
                });
                this.auditarEdicao(u, atual, antes);
                if (deixaDeSerAdmin && permissoesAntes.length) {
                    this.registrarHistorico(u, atual, [], permissoesAntes);
                    u.permissoes = [];
                }
                if (b.senha) {
                    u.senha = b.senha;
                    this.auditar(u, atual, 'SENHA_REDEFINIDA', 'Senha redefinida pela administração');
                }
                if (estavaAtivo !== u.ativo) this.auditar(u, atual, u.ativo ? 'REATIVACAO' : 'DESATIVACAO', u.ativo ? 'Conta reativada pela administração' : 'Conta desativada pela administração');
            }
            this.salvarDb();
            return m === 'DELETE' ? null : this.usuarioDto(u);
        }
        throw new DemoError(404, 'Recurso não encontrado');
    }
}
