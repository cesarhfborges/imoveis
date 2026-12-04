import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { MessageService } from 'primeng/api';
import { SkeletonModule } from 'primeng/skeleton';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { ETAPAS_CONTATO, FatiaPainel, PeriodoPainel, RelatorioAnuncio } from '@/app/core/models/models';
import { AreaGestao, GestaoAnunciosService } from '@/app/core/services/imovel.service';
import { ConfigService } from '@/app/core/services/config.service';
import { mensagemErro } from '@/app/core/services/api.service';
import { PageHeader } from '@/app/shared/components/page-header';
import { StatCard } from '@/app/shared/components/stat-card';
import { EmptyState } from '@/app/shared/components/empty-state';
import { GraficoCard } from '@/app/shared/components/painel/grafico-card';
import { PeriodoSelect } from '@/app/shared/components/painel/periodo-select';
import { CoresGraficoService } from '@/app/shared/components/painel/cores-grafico.service';
import { dadosLinha, dadosRanking, numero, opcoesBarra, opcoesLinha, rotuloDia, semDados, variacao } from '@/app/shared/components/painel/graficos';
import { TabelaResponsiva } from '@/app/shared/directives/tabela-responsiva';

/**
 * Relatório de um anúncio: visitas, contatos e favoritos no período, comparação com os outros anúncios do anunciante,
 * funil (do interesse ao fechamento), padrões de visita, comparação com o mercado (região e imóveis mais parecidos),
 * qualidade do anúncio e histórico de preço.
 */
@Component({
    selector: 'app-relatorio-anuncio-page',
    imports: [CurrencyPipe, DatePipe, RouterLink, SkeletonModule, TableModule, TagModule, TabelaResponsiva, PageHeader, StatCard, EmptyState, GraficoCard, PeriodoSelect],
    template: `
        <app-page-header titulo="Relatório do anúncio" [subtitulo]="r() ? r()!.anuncio.codigo + ' · ' + r()!.anuncio.titulo : 'Visitas, contatos e favoritos'">
            <app-periodo-select [(periodo)]="periodo" />
        </app-page-header>
        <a [routerLink]="base" class="inline-flex items-center gap-1 text-primary font-medium hover:underline mb-4"><i class="pi pi-arrow-left" aria-hidden="true"></i> Voltar aos anúncios</a>

        @if (erro()) {
            <div class="card"><app-empty-state titulo="Relatório indisponível" [texto]="erro()!" icone="pi-chart-line" /></div>
        } @else if (r(); as r) {
            <div class="grid grid-cols-12 gap-4">
                <app-stat-card class="col-span-12 sm:col-span-6 xl:col-span-3" titulo="Visitas" [valor]="fmt(r.resumo.visitas)" icone="pi-eye" cor="bg-blue-100 dark:bg-blue-400/10 text-blue-600 dark:text-blue-400" [variacao]="varVisitas()" />
                <app-stat-card
                    class="col-span-12 sm:col-span-6 xl:col-span-3"
                    titulo="Contatos"
                    [valor]="fmt(r.resumo.contatos)"
                    icone="pi-envelope"
                    cor="bg-orange-100 dark:bg-orange-400/10 text-orange-600 dark:text-orange-400"
                    [variacao]="varContatos()"
                />
                <app-stat-card
                    class="col-span-12 sm:col-span-6 xl:col-span-3"
                    titulo="Novos favoritos"
                    [valor]="fmt(r.resumo.favoritos)"
                    icone="pi-heart"
                    cor="bg-pink-100 dark:bg-pink-400/10 text-pink-600 dark:text-pink-400"
                    [variacao]="varFavoritos()"
                />
                <app-stat-card
                    class="col-span-12 sm:col-span-6 xl:col-span-3"
                    titulo="Taxa de contato"
                    [valor]="taxa(r.resumo.contatos, r.resumo.visitas)"
                    icone="pi-percentage"
                    cor="bg-green-100 dark:bg-green-400/10 text-green-700 dark:text-green-400"
                    detalhe="Contatos a cada 100 visitas"
                />

                <app-grafico-card
                    class="col-span-12 xl:col-span-8"
                    titulo="Por dia"
                    [subtitulo]="'Últimos ' + r.periodo + ' dias'"
                    tipo="line"
                    [dados]="linhas()"
                    [opcoes]="oLinha()"
                    altura="300px"
                    [vazio]="semDados(r.visitasPorDia) && semDados(r.contatosPorDia) && semDados(r.favoritosPorDia)"
                    mensagemVazio="Nenhuma visita, contato ou favorito neste período."
                />

                <section class="col-span-12 xl:col-span-4 card m-0 flex flex-col gap-4" aria-labelledby="rel-comparacao">
                    <h2 id="rel-comparacao" class="text-lg font-semibold m-0">{{ admin ? 'Comparado aos outros anúncios do anunciante' : 'Comparado aos seus outros anúncios' }}</h2>
                    @if (r.comparacao; as c) {
                        @for (item of comparacoes(); track item.rotulo) {
                            <div class="flex flex-col gap-1">
                                <div class="flex items-baseline justify-between gap-2">
                                    <span class="font-medium">{{ item.rotulo }}</span>
                                    <span class="text-sm" [class]="item.classe">{{ item.texto }}</span>
                                </div>
                                <span class="text-sm text-muted-color">Este anúncio: {{ fmt(item.valor) }} · média dos outros: {{ fmtMedia(item.media) }}</span>
                            </div>
                        }
                        <small class="text-muted-color">Média de {{ c.anuncios }} {{ c.anuncios === 1 ? 'anúncio ativo' : 'anúncios ativos' }} no mesmo período.</small>
                    } @else {
                        <p class="text-muted-color m-0">Não há outros anúncios ativos para comparar.</p>
                    }
                </section>

                <!-- Funil: do interesse ao fechamento -->
                <section class="col-span-12 xl:col-span-7 card m-0 flex flex-col gap-4" aria-labelledby="rel-funil">
                    <div>
                        <h2 id="rel-funil" class="text-lg font-semibold m-0">Funil do período</h2>
                        <p class="text-sm text-muted-color mt-1 mb-0">Do interesse ao fechamento, nos últimos {{ r.periodo }} dias. A porcentagem compara cada passo com o anterior.</p>
                    </div>
                    <ol class="list-none m-0 p-0 flex flex-col gap-3">
                        @for (p of funil(); track p.rotulo) {
                            <li class="flex flex-col gap-1">
                                <div class="flex items-baseline justify-between gap-2">
                                    <span class="font-medium flex items-center gap-2"><i class="pi {{ p.icone }} text-primary" aria-hidden="true"></i> {{ p.rotulo }}</span>
                                    <span class="text-sm">
                                        <strong>{{ fmt(p.valor) }}</strong>
                                        @if (p.conversao) {
                                            <span class="text-muted-color"> · {{ p.conversao }}</span>
                                        }
                                    </span>
                                </div>
                                <div class="h-2.5 rounded-full bg-surface-100 dark:bg-surface-800 overflow-hidden" aria-hidden="true">
                                    <div class="h-full rounded-full bg-primary" [style.width.%]="p.largura"></div>
                                </div>
                            </li>
                        }
                    </ol>
                    @if (etapas(); as et) {
                        <div class="flex flex-col gap-2 pt-3 border-t border-surface">
                            <h3 class="text-sm font-semibold m-0">Contatos do período por etapa</h3>
                            <ul class="list-none m-0 p-0 flex flex-wrap gap-2">
                                @for (e of et; track e.value) {
                                    <li><p-tag [severity]="e.severity" [value]="e.label + ': ' + e.total" [rounded]="true" /></li>
                                }
                            </ul>
                        </div>
                    }
                </section>

                <!-- Padrões de visita -->
                <section class="col-span-12 xl:col-span-5 card m-0 flex flex-col gap-4" aria-labelledby="rel-padroes">
                    <h2 id="rel-padroes" class="text-lg font-semibold m-0">Padrões de visita</h2>
                    <dl class="grid grid-cols-2 gap-x-4 gap-y-3 m-0">
                        <dt class="text-muted-color">Média por dia</dt>
                        <dd class="m-0 font-medium">{{ fmtMedia(padroes().mediaDia) }} {{ padroes().mediaDia === 1 ? 'visita' : 'visitas' }}</dd>
                        <dt class="text-muted-color">Melhor dia</dt>
                        <dd class="m-0 font-medium">{{ padroes().melhorDia ? padroes().melhorDia!.rotulo + ' · ' + fmt(padroes().melhorDia!.total) : '—' }}</dd>
                        <dt class="text-muted-color">Dia da semana mais forte</dt>
                        <dd class="m-0 font-medium">{{ padroes().diaSemana ?? '—' }}</dd>
                        <dt class="text-muted-color">Tendência</dt>
                        <dd class="m-0 font-medium" [class]="padroes().tendencia.classe">{{ padroes().tendencia.texto }}</dd>
                        @if (vistosLigado()) {
                            <dt class="text-muted-color">Clientes logados que viram</dt>
                            <dd class="m-0 font-medium">{{ fmt(r.clientesLogados) }}</dd>
                        }
                    </dl>
                    <app-grafico-card
                        titulo="Visitas por dia da semana"
                        [subtitulo]="'Soma dos últimos ' + r.periodo + ' dias'"
                        tipo="bar"
                        [dados]="barrasSemana()"
                        [opcoes]="oBarra()"
                        altura="200px"
                        [vazio]="semDados(r.visitasPorDia)"
                        mensagemVazio="Nenhuma visita neste período."
                    />
                </section>

                <!-- Mercado: região e imóveis mais parecidos -->
                <section class="col-span-12 card m-0 flex flex-col gap-4" aria-labelledby="rel-mercado">
                    <div>
                        <h2 id="rel-mercado" class="text-lg font-semibold m-0">Comparação com o mercado</h2>
                        <p class="text-sm text-muted-color mt-1 mb-0">Anúncios ativos do mesmo tipo e finalidade. Os valores são de anúncios, não de negócios fechados.</p>
                    </div>
                    @if (r.mercado; as m) {
                        <div class="grid grid-cols-12 gap-6">
                            <div class="col-span-12 lg:col-span-5 flex flex-col gap-4">
                                <h3 class="text-base font-semibold m-0">{{ m.escopo === 'BAIRRO' ? 'No bairro' : 'Na cidade' }}: {{ m.regiao }}</h3>
                                <p class="text-sm text-muted-color m-0">
                                    {{ m.anuncios === 1 ? '1 anúncio parecido' : fmt(m.anuncios) + ' anúncios parecidos' }}{{ m.escopo === 'CIDADE' ? ' (o bairro tem menos de 3, então a comparação usa a cidade)' : '' }}.
                                </p>
                                <div class="flex flex-col gap-1">
                                    <div class="flex items-baseline justify-between gap-2">
                                        <span class="font-medium">Preço</span>
                                        <span class="text-sm" [class]="frentePreco(r.anuncio.preco, m.precoMediano).classe">{{ frentePreco(r.anuncio.preco, m.precoMediano).texto }}</span>
                                    </div>
                                    <span class="text-sm text-muted-color">Este anúncio: {{ r.anuncio.preco | currency: 'BRL' : 'symbol' : '1.0-0' }} · mediana: {{ m.precoMediano | currency: 'BRL' : 'symbol' : '1.0-0' }}</span>
                                </div>
                                <div class="flex flex-col gap-1">
                                    <span class="font-medium">Faixa de preço dos parecidos</span>
                                    <div class="relative h-2.5 rounded-full bg-surface-100 dark:bg-surface-800 my-2" aria-hidden="true">
                                        <span class="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-4 h-4 rounded-full bg-primary border-2 border-surface-0 dark:border-surface-900 shadow" [style.left.%]="posicaoFaixa()"></span>
                                    </div>
                                    <div class="flex justify-between text-xs text-muted-color">
                                        <span>{{ m.precoMinimo | currency: 'BRL' : 'symbol' : '1.0-0' }}</span>
                                        <span>{{ m.precoMaximo | currency: 'BRL' : 'symbol' : '1.0-0' }}</span>
                                    </div>
                                    <span class="text-sm text-muted-color">{{ textoMaisBaratos() }}</span>
                                </div>
                                @if (m.precoM2 != null && m.precoM2Mediano != null) {
                                    <div class="flex flex-col gap-1">
                                        <div class="flex items-baseline justify-between gap-2">
                                            <span class="font-medium">Preço por m²</span>
                                            <span class="text-sm" [class]="frentePreco(m.precoM2, m.precoM2Mediano).classe">{{ frentePreco(m.precoM2, m.precoM2Mediano).texto }}</span>
                                        </div>
                                        <span class="text-sm text-muted-color">Este anúncio: {{ m.precoM2 | currency: 'BRL' }} · mediana: {{ m.precoM2Mediano | currency: 'BRL' }}</span>
                                    </div>
                                }
                                <div class="flex flex-col gap-1">
                                    <div class="flex items-baseline justify-between gap-2">
                                        <span class="font-medium">Visitas</span>
                                        <span class="text-sm" [class]="frenteVisitas().classe">{{ frenteVisitas().texto }}</span>
                                    </div>
                                    <span class="text-sm text-muted-color">Este anúncio: {{ fmt(r.resumo.visitas) }} · média dos parecidos: {{ fmtMedia(m.mediaVisitas) }}</span>
                                </div>
                            </div>

                            <div class="col-span-12 lg:col-span-7 flex flex-col gap-4">
                                <div>
                                    <h3 class="text-base font-semibold m-0">Imóveis mais parecidos</h3>
                                    <p class="text-sm text-muted-color mt-1 mb-0">Na mesma cidade, pela proximidade no mapa (ou o mesmo bairro), o mesmo início de endereço, a área útil, a área do lote, os quartos, as suítes e as vagas.</p>
                                </div>
                                @if (m.parecidos.length) {
                                    <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                        <div class="p-3 rounded-border bg-surface-50 dark:bg-surface-800 flex flex-col gap-1">
                                            <span class="text-xs text-muted-color">Preço médio</span>
                                            <span class="font-semibold">{{ m.precoMedioParecidos | currency: 'BRL' : 'symbol' : '1.0-0' }}</span>
                                            <span class="text-xs" [class]="frentePreco(r.anuncio.preco, m.precoMedioParecidos).classe">Este: {{ frentePreco(r.anuncio.preco, m.precoMedioParecidos).texto }}</span>
                                        </div>
                                        <div class="p-3 rounded-border bg-surface-50 dark:bg-surface-800 flex flex-col gap-1">
                                            <span class="text-xs text-muted-color">Preço médio por m²</span>
                                            <span class="font-semibold">{{ m.precoM2MedioParecidos != null ? (m.precoM2MedioParecidos | currency: 'BRL') : '—' }}</span>
                                            @if (m.precoM2 != null && m.precoM2MedioParecidos != null) {
                                                <span class="text-xs" [class]="frentePreco(m.precoM2, m.precoM2MedioParecidos).classe">Este: {{ frentePreco(m.precoM2, m.precoM2MedioParecidos).texto }}</span>
                                            }
                                        </div>
                                        <div class="p-3 rounded-border bg-primary-50 dark:bg-primary-950/40 flex flex-col gap-1">
                                            <span class="text-xs text-muted-color">Valor estimado pelo m²</span>
                                            <span class="font-semibold">{{ m.valorEstimado != null ? (m.valorEstimado | currency: 'BRL' : 'symbol' : '1.0-0') : '—' }}</span>
                                            <span class="text-xs text-muted-color">{{ m.valorEstimado != null ? 'Área útil × m² médio dos parecidos' : 'Informe a área útil para estimar' }}</span>
                                        </div>
                                    </div>
                                    <p-table appTabelaResponsiva [value]="m.parecidos" size="small" [tableStyle]="{ 'min-width': '46rem' }">
                                        <ng-template #header>
                                            <tr>
                                                <th scope="col">Anúncio</th>
                                                <th scope="col">Área / lote</th>
                                                <th scope="col">Quartos</th>
                                                <th scope="col">Preço</th>
                                                <th scope="col">R$/m²</th>
                                                <th scope="col">Distância</th>
                                                <th scope="col">Semelhança</th>
                                            </tr>
                                        </ng-template>
                                        <ng-template #body let-p>
                                            <tr>
                                                <td>
                                                    <a [routerLink]="['/imovel', p.id]" target="_blank" rel="noopener" class="text-primary font-medium hover:underline">{{ p.codigo }}<span class="sr-only"> (abre em nova janela)</span></a>
                                                    <div class="text-xs text-muted-color">{{ p.endereco ? p.endereco + ' · ' : '' }}{{ p.bairro }}</div>
                                                </td>
                                                <td>{{ p.areaUtil != null ? p.areaUtil + ' m²' : '—' }}{{ p.areaTotal != null && p.areaTotal !== p.areaUtil ? ' / ' + p.areaTotal + ' m²' : '' }}</td>
                                                <td>{{ comodos(p.quartos, p.suites, p.vagas) }}</td>
                                                <td>{{ p.preco | currency: 'BRL' : 'symbol' : '1.0-0' }}</td>
                                                <td>{{ p.precoM2 != null ? (p.precoM2 | currency: 'BRL' : 'symbol' : '1.0-0') : '—' }}</td>
                                                <td>
                                                    {{ p.distanciaKm != null ? fmtMedia(p.distanciaKm) + ' km' : '—' }}
                                                    @if (p.mesmaRua) {
                                                        <p-tag value="mesma rua" severity="success" [rounded]="true" styleClass="ml-1 text-xs" />
                                                    }
                                                </td>
                                                <td>{{ p.semelhanca }}%</td>
                                            </tr>
                                        </ng-template>
                                    </p-table>
                                } @else {
                                    <p class="text-muted-color m-0">Nenhum anúncio ativo parecido na cidade.</p>
                                }
                            </div>
                        </div>
                    } @else {
                        <p class="text-muted-color m-0">Não há outros anúncios ativos do mesmo tipo e finalidade na cidade para comparar.</p>
                    }
                </section>

                <!-- Qualidade do anúncio -->
                <section class="col-span-12 lg:col-span-7 card m-0 flex flex-col gap-4" aria-labelledby="rel-qualidade">
                    <div class="flex items-start justify-between gap-4">
                        <div>
                            <h2 id="rel-qualidade" class="text-lg font-semibold m-0">Qualidade do anúncio</h2>
                            <p class="text-sm text-muted-color mt-1 mb-0">Anúncio completo ajuda o cliente a decidir e aparece melhor nos filtros e no mapa.</p>
                        </div>
                        <div class="text-right shrink-0">
                            <span class="text-3xl font-bold" [class]="classeNota()">{{ r.qualidade.nota }}</span><span class="text-muted-color">/100</span>
                        </div>
                    </div>
                    <div class="h-2.5 rounded-full bg-surface-100 dark:bg-surface-800 overflow-hidden" role="progressbar" [attr.aria-valuenow]="r.qualidade.nota" aria-valuemin="0" aria-valuemax="100" aria-labelledby="rel-qualidade">
                        <div class="h-full rounded-full" [class]="fundoNota()" [style.width.%]="r.qualidade.nota"></div>
                    </div>
                    <ul class="list-none m-0 p-0 flex flex-col gap-3">
                        @for (q of r.qualidade.itens; track q.chave) {
                            <li class="flex items-start gap-3">
                                <i class="pi mt-0.5" [class]="q.ok ? 'pi-check-circle text-green-700 dark:text-green-400' : 'pi-exclamation-circle text-orange-700 dark:text-orange-400'" aria-hidden="true"></i>
                                <span class="flex flex-col min-w-0">
                                    <span class="font-medium">{{ q.rotulo }} <span class="sr-only">{{ q.ok ? '(ok)' : '(pendente)' }}</span></span>
                                    <span class="text-sm text-muted-color">{{ q.detalhe }}</span>
                                </span>
                            </li>
                        }
                    </ul>
                    @if (r.qualidade.nota < 100) {
                        <a [routerLink]="base + '/' + r.anuncio.id" class="inline-flex items-center gap-1 text-primary font-medium hover:underline"><i class="pi pi-pencil" aria-hidden="true"></i> Completar o anúncio</a>
                    }
                </section>

                <section class="col-span-12 lg:col-span-5 card m-0" aria-labelledby="rel-anuncio">
                    <h2 id="rel-anuncio" class="text-lg font-semibold mt-0 mb-3">O anúncio</h2>
                    <dl class="grid grid-cols-2 gap-x-4 gap-y-3 m-0">
                        <dt class="text-muted-color">No ar desde</dt>
                        <dd class="m-0 font-medium">{{ r.anuncio.criadoEm | date: 'dd/MM/yyyy' }} ({{ r.anuncio.diasNoAr === 1 ? '1 dia' : r.anuncio.diasNoAr + ' dias' }})</dd>
                        <dt class="text-muted-color">Visualizações desde o início</dt>
                        <dd class="m-0 font-medium">{{ fmt(r.anuncio.visualizacoesTotal) }}</dd>
                        <dt class="text-muted-color">Favoritado por</dt>
                        <dd class="m-0 font-medium">{{ r.anuncio.favoritosAtuais === 1 ? '1 pessoa' : fmt(r.anuncio.favoritosAtuais) + ' pessoas' }}</dd>
                        <dt class="text-muted-color">Preço atual</dt>
                        <dd class="m-0 font-medium">{{ r.anuncio.preco | currency: 'BRL' }}</dd>
                    </dl>
                    <a [routerLink]="base + '/' + r.anuncio.id" class="inline-flex items-center gap-1 text-primary font-medium hover:underline mt-4"><i class="pi pi-pencil" aria-hidden="true"></i> Editar anúncio</a>
                </section>

                <section class="col-span-12 card m-0" aria-labelledby="rel-precos">
                    <h2 id="rel-precos" class="text-lg font-semibold mt-0 mb-3">Histórico de preço</h2>
                    @if (r.precos.length) {
                        <p-table appTabelaResponsiva [value]="r.precos" size="small" [tableStyle]="{ 'min-width': '28rem' }">
                            <ng-template #header>
                                <tr>
                                    <th scope="col">Data</th>
                                    <th scope="col">De</th>
                                    <th scope="col">Para</th>
                                    <th scope="col">Variação</th>
                                </tr>
                            </ng-template>
                            <ng-template #body let-p>
                                <tr>
                                    <td>{{ p.em | date: 'dd/MM/yyyy' }}</td>
                                    <td>{{ p.anterior | currency: 'BRL' }}</td>
                                    <td>{{ p.novo | currency: 'BRL' }}</td>
                                    <td [class]="p.novo < p.anterior ? 'text-green-700 dark:text-green-400' : 'text-orange-700 dark:text-orange-400'">{{ percentual(p.anterior, p.novo) }}</td>
                                </tr>
                            </ng-template>
                        </p-table>
                    } @else {
                        <p class="text-muted-color m-0">O preço não mudou desde que o anúncio foi publicado.</p>
                    }
                </section>
            </div>
        } @else {
            <div class="grid grid-cols-12 gap-4">
                @for (i of [1, 2, 3, 4]; track i) {
                    <p-skeleton class="col-span-12 sm:col-span-6 xl:col-span-3" height="110px" />
                }
                <p-skeleton class="col-span-12" height="300px" />
            </div>
        }
    `
})
export class RelatorioAnuncioPage {
    private route = inject(ActivatedRoute);
    private gestao = inject(GestaoAnunciosService);
    private msg = inject(MessageService);
    private cores = inject(CoresGraficoService).cores;

    area: AreaGestao = this.route.snapshot.data['area'];
    admin = this.area === 'admin';
    base = this.admin ? '/admin/anuncios' : '/conta/anuncios';
    private id = Number(this.route.snapshot.paramMap.get('id'));

    periodo = signal<PeriodoPainel>(30);
    r = signal<RelatorioAnuncio | null>(null);
    erro = signal<string | null>(null);

    readonly fmt = numero;
    readonly semDados = semDados;
    varVisitas = computed(() => this.var('visitas'));
    varContatos = computed(() => this.var('contatos'));
    varFavoritos = computed(() => this.var('favoritos'));
    oLinha = computed(() => opcoesLinha(this.cores()));
    linhas = computed(() => {
        const r = this.r();
        return r
            ? dadosLinha(this.cores(), [
                  { rotulo: 'Visitas', pontos: r.visitasPorDia },
                  { rotulo: 'Contatos', pontos: r.contatosPorDia },
                  { rotulo: 'Favoritos', pontos: r.favoritosPorDia }
              ])
            : null;
    });
    /** Este anúncio x média dos outros, com o texto "N% acima/abaixo da média". */
    comparacoes = computed(() => {
        const r = this.r();
        if (!r?.comparacao) return [];
        return [
            { rotulo: 'Visitas', valor: r.resumo.visitas, media: r.comparacao.mediaVisitas },
            { rotulo: 'Contatos', valor: r.resumo.contatos, media: r.comparacao.mediaContatos }
        ].map((c) => ({ ...c, ...RelatorioAnuncioPage.frente(c.valor, c.media) }));
    });

    private config = inject(ConfigService).config;
    /** Passos que dependem de regras do site só aparecem com a regra ligada. */
    vistosLigado = computed(() => this.config().vistosRecentes !== false);
    oBarra = computed(() => opcoesBarra(this.cores()));

    /** Passos do funil com a largura da barra (relativa às visitas) e a conversão sobre o passo anterior. */
    funil = computed(() => {
        const f = this.r()?.funil;
        if (!f) return [];
        const passos = [
            { rotulo: 'Visitas', icone: 'pi-eye', valor: f.visitas, de: '' },
            { rotulo: 'Novos favoritos', icone: 'pi-heart', valor: f.favoritos, de: 'das visitas' },
            { rotulo: 'Contatos', icone: 'pi-envelope', valor: f.contatos, de: 'das visitas' }
        ];
        if (this.config().agendamentoVisita !== false) {
            passos.push({ rotulo: 'Visitas agendadas', icone: 'pi-calendar', valor: f.agendamentos, de: 'dos contatos' });
            passos.push({ rotulo: 'Visitas confirmadas', icone: 'pi-calendar-plus', valor: f.agendamentosConfirmados, de: 'das agendadas' });
        }
        const topo = Math.max(...passos.map((p) => p.valor), 1);
        return passos.map((p, i) => {
            // favoritos e contatos comparam com as visitas; os demais, com o passo anterior
            const base = i === 0 ? null : i <= 2 ? passos[0].valor : passos[i - 1].valor;
            return {
                ...p,
                largura: p.valor ? Math.max(2, (p.valor / topo) * 100) : 0,
                conversao: base == null ? '' : base ? `${this.taxa(p.valor, base)} ${p.de}` : ''
            };
        });
    });

    /** Contatos do período por etapa (só com a regra "Etapas dos contatos" ligada e algum contato). */
    etapas = computed(() => {
        const r = this.r();
        if (!r || this.config().etapasContatos === false || !r.funil.contatos) return null;
        return ETAPAS_CONTATO.map((e) => ({ ...e, total: r.funil.etapas[e.value] ?? 0 })).filter((e) => e.total > 0);
    });

    /** Média diária, melhor dia, dia da semana mais forte e tendência (2ª metade x 1ª metade do período). */
    padroes = computed(() => {
        const serie = this.r()?.visitasPorDia ?? [];
        const total = serie.reduce((t, p) => t + p.total, 0);
        const melhor = serie.reduce<(typeof serie)[number] | null>((m, p) => (p.total > (m?.total ?? 0) ? p : m), null);
        const semana = this.porDiaSemana();
        const forte = semana.reduce<FatiaPainel | null>((m, f) => (f.total > (m?.total ?? 0) ? f : m), null);
        const meio = Math.floor(serie.length / 2);
        const antes = serie.slice(0, meio).reduce((t, p) => t + p.total, 0);
        const depois = serie.slice(serie.length - meio).reduce((t, p) => t + p.total, 0);
        const v = variacao(depois, antes);
        const tendencia =
            !total || v == null
                ? { texto: total ? 'subindo (sem visitas no início do período)' : '—', classe: total ? 'text-green-700 dark:text-green-400' : '' }
                : Math.abs(v) < 5
                  ? { texto: 'estável', classe: '' }
                  : v > 0
                    ? { texto: `subindo ${v}%`, classe: 'text-green-700 dark:text-green-400' }
                    : { texto: `caindo ${-v}%`, classe: 'text-orange-700 dark:text-orange-400' };
        return {
            mediaDia: serie.length ? total / serie.length : 0,
            melhorDia: melhor ? { rotulo: rotuloDia(melhor.dia), total: melhor.total } : null,
            diaSemana: forte ? forte.rotulo : null,
            tendencia
        };
    });
    barrasSemana = computed(() => dadosRanking(this.cores(), this.porDiaSemana(), 'Visitas'));

    /** Posição do preço do anúncio na faixa mínimo–máximo dos parecidos (0 a 100). */
    posicaoFaixa = computed(() => {
        const r = this.r();
        const m = r?.mercado;
        if (!r || !m || m.precoMaximo === m.precoMinimo) return 50;
        return Math.min(100, Math.max(0, ((r.anuncio.preco - m.precoMinimo) / (m.precoMaximo - m.precoMinimo)) * 100));
    });
    textoMaisBaratos = computed(() => {
        const m = this.r()?.mercado;
        if (!m) return '';
        const n = m.maisBaratos;
        if (n === 0) return 'Nenhum dos parecidos custa menos que este anúncio.';
        if (n === m.anuncios) return 'Todos os parecidos custam menos que este anúncio.';
        return `${this.fmt(n)} de ${this.fmt(m.anuncios)} ${n === 1 ? 'custa' : 'custam'} menos que este anúncio.`;
    });
    frenteVisitas = computed(() => {
        const r = this.r();
        return r?.mercado ? RelatorioAnuncioPage.frente(r.resumo.visitas, r.mercado.mediaVisitas) : { texto: '', classe: '' };
    });
    classeNota = computed(() => {
        const n = this.r()?.qualidade.nota ?? 0;
        return n >= 80 ? 'text-green-700 dark:text-green-400' : n >= 50 ? 'text-orange-700 dark:text-orange-400' : 'text-red-700 dark:text-red-400';
    });
    fundoNota = computed(() => {
        const n = this.r()?.qualidade.nota ?? 0;
        return n >= 80 ? 'bg-green-600' : n >= 50 ? 'bg-orange-500' : 'bg-red-600';
    });

    constructor() {
        inject(ConfigService).definirTitulo('Relatório do anúncio');
        effect(() => {
            const dias = this.periodo();
            untracked(() => this.carregar(dias));
        });
    }

    private carregar(dias: PeriodoPainel) {
        this.gestao.relatorio(this.area, this.id, dias).subscribe({
            next: (r) => {
                this.r.set(r);
                this.erro.set(null);
            },
            error: (e) => {
                this.erro.set(mensagemErro(e));
                this.msg.add({ severity: 'error', summary: 'Relatório do anúncio', detail: mensagemErro(e) });
            }
        });
    }

    private var(campo: 'visitas' | 'contatos' | 'favoritos'): number | null {
        const r = this.r()?.resumo;
        if (!r) return null;
        const anterior = { visitas: r.visitasAnterior, contatos: r.contatosAnterior, favoritos: r.favoritosAnterior }[campo];
        return variacao(r[campo], anterior);
    }

    /** Visitas somadas por dia da semana, de segunda a domingo. */
    private porDiaSemana(): FatiaPainel[] {
        const nomes = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
        const totais = [0, 0, 0, 0, 0, 0, 0];
        for (const p of this.r()?.visitasPorDia ?? []) {
            const [a, m, d] = p.dia.split('-').map(Number);
            totais[new Date(a, m - 1, d).getDay()] += p.total;
        }
        return [1, 2, 3, 4, 5, 6, 0].map((i) => ({ rotulo: nomes[i], total: totais[i] }));
    }

    /** Preço frente a uma referência: abaixo = mais competitivo (verde); acima = mais caro (laranja); até 3% = na média. */
    frentePreco(valor: number, ref: number | null): { texto: string; classe: string } {
        if (!ref) return { texto: '—', classe: 'text-muted-color' };
        const p = Math.round(((valor - ref) / ref) * 100);
        if (Math.abs(p) <= 3) return { texto: 'na média', classe: 'text-muted-color' };
        return p > 0 ? { texto: `${p}% acima`, classe: 'text-orange-700 dark:text-orange-400' } : { texto: `${-p}% abaixo`, classe: 'text-green-700 dark:text-green-400' };
    }

    comodos(quartos: number | null, suites: number | null, vagas: number | null): string {
        const partes = [quartos != null ? `${quartos} qto` : null, suites ? `${suites} suíte${suites > 1 ? 's' : ''}` : null, vagas ? `${vagas} vaga${vagas > 1 ? 's' : ''}` : null].filter(Boolean);
        return partes.length ? partes.join(' · ') : '—';
    }

    taxa(contatos: number, visitas: number): string {
        return visitas ? `${((contatos / visitas) * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%` : '—';
    }

    fmtMedia(n: number): string {
        return n.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
    }

    percentual(de: number, para: number): string {
        if (!de) return '—';
        const p = ((para - de) / de) * 100;
        return `${p > 0 ? '+' : ''}${p.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`;
    }

    /**
     * Texto da comparação com a média. Diferença menor que 0,5 conta como "na média" (contagens inteiras contra
     * médias fracionadas, ex.: 0 contatos x média 0,007); de 2x em diante, "N× a média" no lugar de "+7895%".
     */
    static frente(valor: number, media: number): { texto: string; classe: string } {
        const acima = 'text-green-700 dark:text-green-400';
        const abaixo = 'text-orange-700 dark:text-orange-400';
        if (Math.abs(valor - media) < 0.5) return { texto: 'na média', classe: 'text-muted-color' };
        if (media < 0.5) return { texto: 'acima da média', classe: acima };
        if (valor >= media * 2) return { texto: `${(valor / media).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}× a média`, classe: acima };
        const p = Math.round(((valor - media) / media) * 100);
        return p > 0 ? { texto: `${p}% acima da média`, classe: acima } : { texto: `${-p}% abaixo da média`, classe: abaixo };
    }
}
