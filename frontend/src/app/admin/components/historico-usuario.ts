import { ChangeDetectionStrategy, Component, effect, inject, input, signal, untracked } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TableLazyLoadEvent, TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { SelectModule } from 'primeng/select';
import { MessageModule } from 'primeng/message';
import { AdminService } from '@/app/core/services/conta.service';
import { mensagemErro } from '@/app/core/services/api.service';
import { EventoConta, OrigemEvento, PageResponse, RegistroAuditoria } from '@/app/core/models/models';
import { rotuloPermissao } from '@/app/core/models/permissoes';
import { TabelaResponsiva } from '@/app/shared/directives/tabela-responsiva';

type Severidade = 'success' | 'info' | 'warn' | 'danger' | 'secondary' | 'contrast';

/** Como cada evento aparece: rótulo, ícone e cor da etiqueta. */
export const EVENTOS: Record<EventoConta, { rotulo: string; icone: string; cor: Severidade }> = {
    CRIACAO: { rotulo: 'Cadastro', icone: 'pi pi-user-plus', cor: 'success' },
    EDICAO: { rotulo: 'Edição', icone: 'pi pi-pencil', cor: 'info' },
    SENHA_ALTERADA: { rotulo: 'Senha alterada', icone: 'pi pi-key', cor: 'warn' },
    SENHA_REDEFINIDA: { rotulo: 'Senha redefinida', icone: 'pi pi-key', cor: 'warn' },
    SENHA_RECUPERADA: { rotulo: 'Senha recuperada', icone: 'pi pi-envelope', cor: 'warn' },
    DESATIVACAO: { rotulo: 'Desativação', icone: 'pi pi-ban', cor: 'danger' },
    REATIVACAO: { rotulo: 'Reativação', icone: 'pi pi-check-circle', cor: 'success' },
    BANIMENTO: { rotulo: 'Banimento', icone: 'pi pi-flag', cor: 'danger' },
    TIPO_CONTA: { rotulo: 'Tipo de conta', icone: 'pi pi-arrow-right-arrow-left', cor: 'contrast' },
    PERMISSOES: { rotulo: 'Permissões', icone: 'pi pi-shield', cor: 'contrast' },
    TOKEN_CRIADO: { rotulo: 'Token criado', icone: 'pi pi-code', cor: 'secondary' },
    TOKEN_ALTERADO: { rotulo: 'Token alterado', icone: 'pi pi-code', cor: 'secondary' },
    TOKEN_REVOGADO: { rotulo: 'Token revogado', icone: 'pi pi-code', cor: 'secondary' },
    EXCLUSAO_SOLICITADA: { rotulo: 'Remoção pedida', icone: 'pi pi-trash', cor: 'danger' },
    EXCLUSAO_CANCELADA: { rotulo: 'Remoção cancelada', icone: 'pi pi-undo', cor: 'secondary' }
};

const ORIGENS: Record<OrigemEvento, string> = {
    ADMIN: 'Administração',
    PROPRIO: 'O próprio usuário',
    MODERACAO: 'Moderação',
    SISTEMA: 'Sistema'
};

const VAZIA: PageResponse<RegistroAuditoria> = { content: [], page: 0, size: 10, totalElements: 0, totalPages: 0 };

/**
 * Histórico da conta (auditoria): tabela paginada do mais novo ao mais antigo, com filtro por tipo de evento; um
 * clique na linha (ou no botão "Detalhes") abre a modal com tudo o que foi registrado.
 */
@Component({
    selector: 'app-historico-usuario',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [DatePipe, FormsModule, TableModule, TabelaResponsiva, TagModule, ButtonModule, DialogModule, SelectModule, MessageModule],
    template: `
        <div class="flex flex-wrap items-end justify-between gap-3 mb-4">
            <p class="text-sm text-muted-color m-0 max-w-2xl">Tudo o que aconteceu com esta conta: cadastro, edições, senha, situação, permissões e tokens. Quem fez, de onde e quando. Clique numa linha para ver os detalhes.</p>
            <div class="flex flex-col gap-1">
                <label for="hist-evento" class="text-sm font-medium">Tipo de evento</label>
                <p-select inputId="hist-evento" [options]="opcoesEvento" optionLabel="label" optionValue="value" [ngModel]="evento()" (ngModelChange)="filtrar($event)" [showClear]="true" placeholder="Todos" class="w-full sm:w-56" />
            </div>
        </div>

        @if (erro()) {
            <p-message severity="error" [text]="erro()!" styleClass="mb-4" />
        }

        <p-table
            appTabelaResponsiva
            [value]="pagina().content"
            [lazy]="true"
            [paginator]="true"
            [rows]="10"
            [first]="primeiro()"
            [totalRecords]="pagina().totalElements"
            [loading]="carregando()"
            (onLazyLoad)="paginar($event)"
            dataKey="id"
            [rowHover]="true"
            [tableStyle]="{ 'min-width': '48rem' }"
        >
            <ng-template #header>
                <tr>
                    <th scope="col" class="w-40">Data e hora</th>
                    <th scope="col" class="w-48">Evento</th>
                    <th scope="col">Descrição</th>
                    <th scope="col" class="w-52">Feito por</th>
                    <th scope="col" class="w-16"><span class="sr-only">Detalhes</span></th>
                </tr>
            </ng-template>
            <ng-template #body let-r>
                <tr class="cursor-pointer" (click)="abrir(r)">
                    <td class="whitespace-nowrap">{{ r.em | date: 'dd/MM/yyyy HH:mm' }}</td>
                    <td class="whitespace-nowrap"><p-tag [value]="evt(r).rotulo" [icon]="evt(r).icone" [severity]="evt(r).cor" /></td>
                    <td>{{ r.resumo || '—' }}</td>
                    <td>
                        <div class="font-medium">{{ autor(r) }}</div>
                        <div class="text-xs text-muted-color">{{ origem(r) }}</div>
                    </td>
                    <td class="text-right">
                        <!-- o clique na linha é atalho do mouse; o botão é o caminho acessível (teclado/leitor de tela) -->
                        <p-button icon="pi pi-search" [text]="true" [rounded]="true" (onClick)="abrir(r); $event.stopPropagation()" [ariaLabel]="'Detalhes: ' + evt(r).rotulo + ' em ' + (r.em | date: 'dd/MM/yyyy HH:mm')" />
                    </td>
                </tr>
            </ng-template>
            <ng-template #emptymessage>
                <tr>
                    <td colspan="5" class="text-center text-muted-color py-6">{{ evento() ? 'Nenhum evento deste tipo.' : 'Nenhum evento registrado.' }}</td>
                </tr>
            </ng-template>
        </p-table>

        <p-dialog
            [blockScroll]="true"
            [visible]="!!aberto()"
            (visibleChange)="!$event && aberto.set(null)"
            [modal]="true"
            [dismissableMask]="true"
            [header]="aberto() ? evt(aberto()!).rotulo : ''"
            [style]="{ width: '40rem' }"
            [breakpoints]="{ '575px': '95vw' }"
        >
            @if (aberto(); as r) {
                <dl class="hist-dados">
                    <dt>Quando</dt>
                    <dd>{{ r.em | date: "dd/MM/yyyy 'às' HH:mm:ss" }}</dd>
                    <dt>Evento</dt>
                    <dd><p-tag [value]="evt(r).rotulo" [icon]="evt(r).icone" [severity]="evt(r).cor" /></dd>
                    <dt>Descrição</dt>
                    <dd>{{ r.resumo || '—' }}</dd>
                    <dt>Feito por</dt>
                    <dd>
                        {{ autor(r) }}
                        @if (r.autorId) {
                            <span class="text-muted-color"> (conta nº {{ r.autorId }})</span>
                        }
                    </dd>
                    <dt>Origem</dt>
                    <dd>{{ origem(r) }}</dd>
                    <dt>Endereço IP</dt>
                    <dd>{{ r.ip || 'Não registrado' }}</dd>
                </dl>

                @if (r.detalhes?.alteracoes?.length) {
                    <h3 class="text-base font-semibold mt-5 mb-2">Campos alterados</h3>
                    <div class="overflow-x-auto">
                        <table class="hist-campos">
                            <caption class="sr-only">
                                Valores antes e depois de cada campo
                            </caption>
                            <thead>
                                <tr>
                                    <th scope="col">Campo</th>
                                    <th scope="col">Antes</th>
                                    <th scope="col">Depois</th>
                                </tr>
                            </thead>
                            <tbody>
                                @for (a of r.detalhes!.alteracoes!; track a.campo) {
                                    <tr>
                                        <th scope="row">{{ a.campo }}</th>
                                        <td [class.text-muted-color]="!a.antes">{{ a.antes ?? '(vazio)' }}</td>
                                        <td [class.text-muted-color]="!a.depois">{{ a.depois ?? '(vazio)' }}</td>
                                    </tr>
                                }
                            </tbody>
                        </table>
                    </div>
                }
                @if (r.detalhes?.adicionadas?.length) {
                    <h3 class="text-base font-semibold mt-5 mb-2">Permissões concedidas</h3>
                    <div class="flex flex-wrap gap-1">
                        @for (p of r.detalhes!.adicionadas!; track p) {
                            <p-tag severity="success" icon="pi pi-plus" [value]="rotulo(p)" />
                        }
                    </div>
                }
                @if (r.detalhes?.removidas?.length) {
                    <h3 class="text-base font-semibold mt-5 mb-2">Permissões retiradas</h3>
                    <div class="flex flex-wrap gap-1">
                        @for (p of r.detalhes!.removidas!; track p) {
                            <p-tag severity="danger" icon="pi pi-minus" [value]="rotulo(p)" />
                        }
                    </div>
                }
                @if (r.detalhes?.observacao) {
                    <h3 class="text-base font-semibold mt-5 mb-2">Observação</h3>
                    <p class="m-0 whitespace-pre-line">{{ r.detalhes!.observacao }}</p>
                }
            }
            <ng-template #footer>
                <p-button label="Fechar" [text]="true" (onClick)="aberto.set(null)" />
            </ng-template>
        </p-dialog>
    `,
    styles: `
        .hist-dados {
            display: grid;
            grid-template-columns: max-content 1fr;
            gap: 0.5rem 1rem;
            margin: 0;
        }
        .hist-dados dt {
            color: var(--p-text-muted-color);
            font-weight: 500;
        }
        .hist-dados dd {
            margin: 0;
            min-width: 0;
            overflow-wrap: anywhere;
        }
        .hist-campos {
            width: 100%;
            border-collapse: collapse;
            font-size: 0.875rem;
        }
        .hist-campos th,
        .hist-campos td {
            text-align: left;
            vertical-align: top;
            padding: 0.5rem 0.625rem;
            border-bottom: 1px solid var(--p-content-border-color);
            overflow-wrap: anywhere;
        }
        .hist-campos thead th {
            color: var(--p-text-muted-color);
            font-weight: 600;
        }
        .hist-campos tbody th {
            font-weight: 600;
            white-space: nowrap;
        }
    `
})
export class HistoricoUsuario {
    private admin = inject(AdminService);

    /** Conta cujo histórico é mostrado. */
    readonly usuarioId = input.required<number>();
    /** Mude o valor (ex.: depois de salvar) para recarregar a primeira página. */
    readonly versao = input(0);

    readonly opcoesEvento = (Object.keys(EVENTOS) as EventoConta[]).map((value) => ({ value, label: EVENTOS[value].rotulo }));

    pagina = signal<PageResponse<RegistroAuditoria>>(VAZIA);
    carregando = signal(false);
    erro = signal<string | null>(null);
    evento = signal<EventoConta | null>(null);
    primeiro = signal(0);
    aberto = signal<RegistroAuditoria | null>(null);
    private paginaAtual = 0;

    constructor() {
        // conta trocada ou "versao" nova: volta para a primeira página
        effect(() => {
            this.usuarioId();
            this.versao();
            untracked(() => this.irPara(0));
        });
    }

    evt(r: RegistroAuditoria) {
        return EVENTOS[r.evento] ?? { rotulo: r.evento, icone: 'pi pi-info-circle', cor: 'secondary' as Severidade };
    }

    autor(r: RegistroAuditoria): string {
        if (r.autorNome) return r.autorNome;

        return r.origem === 'MODERACAO' || r.origem === 'SISTEMA' ? ORIGENS[r.origem] : 'Conta removida';
    }

    origem(r: RegistroAuditoria): string {
        return ORIGENS[r.origem] ?? r.origem;
    }

    rotulo(p: string): string {
        return rotuloPermissao(p);
    }

    abrir(r: RegistroAuditoria) {
        this.aberto.set(r);
    }

    filtrar(evento: EventoConta | null) {
        this.evento.set(evento ?? null);
        this.irPara(0);
    }

    paginar(e: TableLazyLoadEvent) {
        const pagina = Math.floor((e.first ?? 0) / (e.rows ?? 10));
        if (pagina !== this.paginaAtual) this.irPara(pagina);
    }

    private irPara(pagina: number) {
        this.paginaAtual = pagina;
        this.primeiro.set(pagina * 10);
        this.carregando.set(true);
        this.erro.set(null);
        this.admin.historicoUsuario(this.usuarioId(), pagina, 10, this.evento()).subscribe({
            next: (p) => {
                this.pagina.set(p);
                this.carregando.set(false);
            },
            error: (e) => {
                this.pagina.set(VAZIA);
                this.erro.set(mensagemErro(e, 'Não foi possível carregar o histórico.'));
                this.carregando.set(false);
            }
        });
    }
}
