import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { DatePipe } from '@angular/common';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { TableModule } from 'primeng/table';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { InputNumberModule } from 'primeng/inputnumber';
import { MessageModule } from 'primeng/message';
import { TagModule } from 'primeng/tag';
import { DialogModule } from 'primeng/dialog';
import { TooltipModule } from 'primeng/tooltip';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ApiToken, EscoposDisponiveis, Perfil, Permissao, perfilLabel } from '@/app/core/models/models';
import { rotuloEscopo } from '@/app/core/models/escopos-token';
import { ContaService } from '@/app/core/services/conta.service';
import { AuthService } from '@/app/core/services/auth.service';
import { ConfigService } from '@/app/core/services/config.service';
import { DemoModeService } from '@/app/core/interceptors/demo.interceptor';
import { mensagemErro } from '@/app/core/services/api.service';
import { PageHeader } from '@/app/shared/components/page-header';
import { TabelaResponsiva } from '@/app/shared/directives/tabela-responsiva';
import { EscoposToken } from '@/app/shared/components/escopos-token';

/** Tokens Bearer para a API aberta (/api/v1). O valor aparece uma única vez, na criação. */
@Component({
    selector: 'app-api-tokens-page',
    imports: [DatePipe, ReactiveFormsModule, TableModule, TabelaResponsiva, ButtonModule, InputTextModule, SelectModule, InputNumberModule, MessageModule, TagModule, DialogModule, TooltipModule, PageHeader, EscoposToken],
    template: `
        <app-page-header titulo="Tokens da API" subtitulo="Integre outros sistemas usando a API aberta com autenticação Bearer. Disponível para corretores e administradores." />

        <div class="grid grid-cols-12 gap-6">
            <form class="card col-span-12 lg:col-span-5 flex flex-col gap-4 m-0" [formGroup]="form" (ngSubmit)="criar()">
                <h2 class="text-lg font-semibold m-0">Novo token</h2>
                <div class="flex flex-col gap-2">
                    <label for="tk-nome">Nome (para você reconhecer)</label>
                    <input pInputText id="tk-nome" formControlName="nome" placeholder="Ex.: Integração do meu CRM" />
                </div>
                <div class="flex flex-col gap-2">
                    <label for="tk-perfil">Perfil do token</label>
                    <p-select inputId="tk-perfil" formControlName="perfil" [options]="perfis()" optionLabel="label" optionValue="value" styleClass="w-full" />
                </div>
                <div class="flex flex-col gap-2">
                    <label for="tk-dias">Validade em dias (vazio = sem validade)</label>
                    <p-inputnumber inputId="tk-dias" formControlName="validadeDias" [min]="1" [max]="3650" styleClass="w-full" inputStyleClass="w-full" />
                </div>
                <fieldset class="border-0 p-0 m-0 flex flex-col gap-1">
                    <legend class="font-medium mb-1">Permissões do token</legend>
                    <p class="text-sm text-muted-color m-0">
                        Marque só o que o sistema integrado precisa.
                        @if (perfilEscolhido() === 'ADMIN') {
                            O token nunca passa do que você pode no painel: se perder uma permissão lá, ele perde junto.
                        } @else {
                            O token só alcança os seus próprios anúncios e contatos.
                        }
                    </p>
                    <app-escopos-token prefixo="tk-novo" [disponiveis]="disponiveisDoPerfil()" [(selecionados)]="escoposNovo" />
                    @if (tentou() && !escoposNovo().length) {
                        <small class="text-red-600 dark:text-red-400" role="alert">Escolha pelo menos uma permissão.</small>
                    }
                </fieldset>
                <div class="flex justify-end"><p-button type="submit" label="Gerar token" icon="pi pi-key" [loading]="criando()" /></div>

                @if (novoToken()) {
                    <p-message severity="success">
                        <div class="flex flex-col gap-2 w-full">
                            <strong>Copie agora: este valor não será mostrado de novo.</strong>
                            <code class="break-all bg-surface-0 dark:bg-surface-900 p-2 rounded-border text-sm">{{ novoToken() }}</code>
                            <p-button label="Copiar" icon="pi pi-copy" size="small" [outlined]="true" (onClick)="copiar()" />
                        </div>
                    </p-message>
                }
            </form>

            <div class="card col-span-12 lg:col-span-7 m-0">
                <div class="flex flex-wrap items-center justify-between gap-2 mb-2">
                    <h2 class="text-lg font-semibold m-0">Como usar</h2>
                    @if (documentacao()) {
                        <a href="/api/docs" target="_blank" rel="noopener" class="p-button p-button-outlined p-button-sm no-underline">
                            <i class="pi pi-book mr-2" aria-hidden="true"></i>Documentação da API<span class="sr-only"> (abre em nova aba)</span>
                        </a>
                    }
                </div>
                <pre class="bg-surface-100 dark:bg-surface-800 p-3 rounded-border text-sm overflow-x-auto"><code>curl -H "Authorization: Bearer imv_..." \\
  "{{ origem }}/api/v1/imoveis?finalidade=VENDA&amp;cidade=Brasília"</code></pre>
                <ul class="text-sm text-muted-color pl-4 leading-7">
                    <li><code>GET /api/v1/imoveis</code>, <code>/api/v1/imoveis/&#123;id&#125;</code>: consulta de anúncios (permissão "Imóveis publicados · Consultar")</li>
                    <li><code>/api/v1/corretor/imoveis</code>: seus anúncios (token com perfil Corretor)</li>
                    <li><code>/api/v1/admin/imoveis</code>: todos os anúncios (token com perfil Administrador)</li>
                    <li>Sem a permissão da operação, a API responde <code>403</code>. Cada operação da documentação mostra a permissão exigida.</li>
                </ul>
            </div>

            <div class="card col-span-12 m-0">
                <h2 class="text-lg font-semibold mt-0">Tokens ativos</h2>
                <p-table appTabelaResponsiva [value]="tokens()" dataKey="id" [tableStyle]="{ 'min-width': '40rem' }">
                    <ng-template #header>
                        <tr>
                            <th scope="col">Nome</th>
                            <th scope="col">Início</th>
                            <th scope="col">Perfil</th>
                            <th scope="col">Permissões</th>
                            <th scope="col">Criado</th>
                            <th scope="col">Expira</th>
                            <th scope="col">Último uso</th>
                            <th scope="col"><span class="sr-only">Ações</span></th>
                        </tr>
                    </ng-template>
                    <ng-template #body let-t>
                        <tr>
                            <td>{{ t.nome }}</td>
                            <td>
                                <code>{{ t.prefixo }}…</code>
                            </td>
                            <td><p-tag [value]="rotulo(t.perfil)" severity="secondary" /></td>
                            <td>
                                <span class="inline-flex items-center gap-2 whitespace-nowrap">
                                    <span [pTooltip]="listaEscopos(t.escopos)" tooltipPosition="top" tabindex="0" [attr.aria-label]="t.escopos.length + ' permissões: ' + listaEscopos(t.escopos)">{{ t.escopos.length }} {{ t.escopos.length === 1 ? 'permissão' : 'permissões' }}</span>
                                    @if (t.efetivos.length < t.escopos.length) {
                                        <p-tag severity="warn" icon="pi pi-exclamation-triangle" [value]="'Valem ' + t.efetivos.length" [pTooltip]="'Você não tem mais no painel: ' + listaEscopos(faltando(t))" tooltipPosition="top" tabindex="0" />
                                    }
                                </span>
                            </td>
                            <td>{{ t.criadoEm | date: 'dd/MM/yyyy' }}</td>
                            <td>{{ t.expiraEm ? (t.expiraEm | date: 'dd/MM/yyyy') : 'Nunca' }}</td>
                            <td>{{ t.ultimoUso ? (t.ultimoUso | date: 'dd/MM/yyyy HH:mm') : '—' }}</td>
                            <td class="text-right whitespace-nowrap">
                                <p-button icon="pi pi-pencil" severity="secondary" [text]="true" [rounded]="true" (onClick)="editar(t)" [ariaLabel]="'Permissões de ' + t.nome" pTooltip="Permissões" tooltipPosition="top" />
                                <p-button icon="pi pi-trash" severity="danger" [text]="true" [rounded]="true" (onClick)="revogar(t)" [ariaLabel]="'Revogar ' + t.nome" pTooltip="Revogar" tooltipPosition="top" />
                            </td>
                        </tr>
                    </ng-template>
                    <ng-template #emptymessage>
                        <tr>
                            <td colspan="8" class="text-center py-6 text-muted-color">Nenhum token ativo.</td>
                        </tr>
                    </ng-template>
                </p-table>
            </div>
        </div>

        <p-dialog [visible]="!!editando()" (visibleChange)="!$event && editando.set(null)" [modal]="true" [style]="{ width: '40rem' }" [breakpoints]="{ '640px': '95vw' }" [header]="'Permissões do token ' + (editando()?.nome ?? '')" [draggable]="false">
            @if (editando(); as t) {
                <p class="text-sm text-muted-color mt-0">A mudança vale na próxima chamada do sistema que usa o token; o valor do token continua o mesmo.</p>
                <app-escopos-token prefixo="tk-edicao" [disponiveis]="disponiveis()[t.perfil] ?? []" [(selecionados)]="escoposEdicao" />
                @if (tentouEdicao() && !escoposEdicao().length) {
                    <small class="text-red-600 dark:text-red-400" role="alert">Escolha pelo menos uma permissão.</small>
                }
            }
            <ng-template #footer>
                <p-button label="Cancelar" severity="secondary" [outlined]="true" (onClick)="editando.set(null)" />
                <p-button label="Salvar" icon="pi pi-check" [loading]="salvandoEdicao()" (onClick)="salvarEdicao()" />
            </ng-template>
        </p-dialog>
    `
})
export class ApiTokensPage {
    private conta = inject(ContaService);
    private config = inject(ConfigService);
    private demo = inject(DemoModeService);
    /** Swagger em /api/docs: regra ligada e com backend de verdade (o modo demonstração não tem). */
    readonly documentacao = computed(() => this.config.config().documentacaoApi !== false && !this.demo.ativo());
    private auth = inject(AuthService);
    private msg = inject(MessageService);
    private confirm = inject(ConfirmationService);
    private fb = inject(NonNullableFormBuilder);

    origem = location.origin;
    tokens = signal<ApiToken[]>([]);
    criando = signal(false);
    novoToken = signal<string | null>(null);
    /** Clientes não têm token de API: só os perfis de corretor e administrador. */
    perfis = computed(() =>
        this.auth
            .sessao()
            .perfisDisponiveis.filter((p) => p !== 'CLIENTE')
            .map((p) => ({ value: p, label: perfilLabel(p) }))
    );

    form = this.fb.group({
        nome: ['', [Validators.required, Validators.maxLength(80)]],
        perfil: this.fb.control<Perfil>(this.auth.perfil() === 'ADMIN' ? 'ADMIN' : 'CORRETOR'),
        validadeDias: this.fb.control<number | null>(90)
    });

    /** O que posso dar a um token de cada perfil (vem do backend: no admin depende das permissões do painel). */
    disponiveis = signal<EscoposDisponiveis>({});
    perfilEscolhido = toSignal(this.form.controls.perfil.valueChanges, { initialValue: this.form.controls.perfil.value });
    disponiveisDoPerfil = computed(() => this.disponiveis()[this.perfilEscolhido()] ?? []);
    escoposNovo = signal<Permissao[]>([]);
    tentou = signal(false);

    editando = signal<ApiToken | null>(null);
    escoposEdicao = signal<Permissao[]>([]);
    tentouEdicao = signal(false);
    salvandoEdicao = signal(false);

    constructor() {
        inject(ConfigService).definirTitulo('Tokens da API');
        this.carregar();
        this.conta.escoposToken().subscribe({ next: (d) => this.disponiveis.set(d), error: () => this.disponiveis.set({}) });
        // ao trocar o perfil, desmarca o que o novo perfil não permite
        this.form.controls.perfil.valueChanges.subscribe((perfil) => {
            const pode = new Set(this.disponiveis()[perfil] ?? []);

            this.escoposNovo.update((l) => l.filter((x) => pode.has(x)));
        });
    }

    listaEscopos(l: readonly Permissao[]) {
        return l.map((p) => rotuloEscopo(p) ?? p).join(', ');
    }

    faltando(t: ApiToken): Permissao[] {
        const valem = new Set(t.efetivos);

        return t.escopos.filter((p) => !valem.has(p));
    }

    editar(t: ApiToken) {
        this.escoposEdicao.set([...t.escopos]);
        this.tentouEdicao.set(false);
        this.editando.set(t);
    }

    salvarEdicao() {
        const t = this.editando();

        if (!t) return;
        this.tentouEdicao.set(true);
        if (!this.escoposEdicao().length) return;
        this.salvandoEdicao.set(true);
        this.conta.alterarEscoposToken(t.id, this.escoposEdicao()).subscribe({
            next: () => {
                this.salvandoEdicao.set(false);
                this.editando.set(null);
                this.msg.add({ severity: 'success', summary: 'Permissões do token salvas' });
                this.carregar();
            },
            error: (e) => {
                this.salvandoEdicao.set(false);
                this.msg.add({ severity: 'error', summary: 'Erro', detail: mensagemErro(e) });
            }
        });
    }

    rotulo(p: Perfil) {
        return perfilLabel(p);
    }

    carregar() {
        this.conta.tokens().subscribe({ next: (t) => this.tokens.set(t), error: () => this.tokens.set([]) });
    }

    criar() {
        this.tentou.set(true);

        if (this.form.invalid || !this.escoposNovo().length) {
            this.form.markAllAsTouched();

            return;
        }

        const v = this.form.getRawValue();

        this.criando.set(true);
        this.conta.criarToken(v.nome, v.perfil, v.validadeDias, this.escoposNovo()).subscribe({
            next: (r) => {
                this.criando.set(false);
                this.novoToken.set(r.token);
                this.form.controls.nome.reset();
                this.escoposNovo.set([]);
                this.tentou.set(false);
                this.carregar();
            },
            error: (e) => {
                this.criando.set(false);
                this.msg.add({ severity: 'error', summary: 'Erro', detail: mensagemErro(e) });
            }
        });
    }

    copiar() {
        navigator.clipboard?.writeText(this.novoToken() ?? '').then(() => this.msg.add({ severity: 'success', summary: 'Token copiado' }));
    }

    revogar(t: ApiToken) {
        this.confirm.confirm({
            header: 'Revogar token',
            message: `Sistemas que usam "${t.nome}" deixarão de funcionar. Continuar?`,
            acceptButtonProps: { label: 'Revogar', severity: 'danger' },
            rejectButtonProps: { label: 'Cancelar', severity: 'secondary', outlined: true },
            accept: () => this.conta.revogarToken(t.id).subscribe(() => this.carregar())
        });
    }
}
