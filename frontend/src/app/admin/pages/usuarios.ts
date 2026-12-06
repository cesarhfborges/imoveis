import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { DatePipe } from '@angular/common';
import { AbstractControl, FormControl, NonNullableFormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { TableLazyLoadEvent, TableModule } from 'primeng/table';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { DialogModule } from 'primeng/dialog';
import { ToggleSwitchModule } from 'primeng/toggleswitch';
import { InputMaskModule } from 'primeng/inputmask';
import { PasswordModule } from 'primeng/password';
import { TagModule } from 'primeng/tag';
import { TooltipModule } from 'primeng/tooltip';
import { MessageModule } from 'primeng/message';
import { IconFieldModule } from 'primeng/iconfield';
import { InputIconModule } from 'primeng/inputicon';
import { ConfirmationService, MessageService } from 'primeng/api';
import { debounceTime } from 'rxjs';
import { PageResponse, Perfil, TipoAnunciante, TipoConta, Usuario, Permissao } from '@/app/core/models/models';
import { TelefonePipe, digitos } from '@/app/core/pipes/formatos';
import { documentoValido, erroDocumento } from '@/app/core/pipes/documentos';
import { AdminService } from '@/app/core/services/conta.service';
import { AuthService } from '@/app/core/services/auth.service';
import { ConfigService } from '@/app/core/services/config.service';
import { mensagemErro } from '@/app/core/services/api.service';
import { PageHeader } from '@/app/shared/components/page-header';
import { TelefoneInput } from '@/app/shared/components/telefone-input';
import { TabelaResponsiva } from '@/app/shared/directives/tabela-responsiva';
import { Teclado } from '@/app/shared/directives/teclado';
import { HistoricoUsuario } from '@/app/admin/components/historico-usuario';

/** Textos de cada tela de pessoas da administração. */
const TELAS: Record<TipoConta, { titulo: string; subtitulo: string; novo: string; singular: string; busca: string }> = {
    CLIENTE: {
        titulo: 'Clientes',
        subtitulo: 'Quem procura imóveis: favoritos, visitas e contatos. Clientes não anunciam.',
        novo: 'Novo cliente',
        singular: 'cliente',
        busca: 'Buscar cliente por nome ou e-mail'
    },
    ANUNCIANTE: {
        titulo: 'Corretores e imobiliárias',
        subtitulo: 'Contas de anunciante: publicam anúncios e atendem contatos. Não entram como cliente.',
        novo: 'Novo corretor ou imobiliária',
        singular: 'anunciante',
        busca: 'Buscar por nome, e-mail ou CRECI'
    },
    ADMIN: {
        titulo: 'Administradores',
        subtitulo: 'Acesso total à administração. Também podem entrar como corretor e como cliente.',
        novo: 'Novo administrador',
        singular: 'administrador',
        busca: 'Buscar administrador por nome ou e-mail'
    }
};

/** O papel que define cada tipo de conta (o backend completa: conta sem CORRETOR também é cliente). */
const PAPEL: Record<TipoConta, Perfil> = { CLIENTE: 'CLIENTE', ANUNCIANTE: 'CORRETOR', ADMIN: 'ADMIN' };
const PREFIXO: Record<TipoConta, string> = { CLIENTE: 'CLIENTES', ANUNCIANTE: 'ANUNCIANTES', ADMIN: 'ADMINS' };

/**
 * Pessoas da administração, uma tela por tipo de conta (rotas /admin/usuarios/clientes, /anunciantes e
 * /administradores, com o tipo no data da rota). Cada tela só lista e só cria o próprio tipo, para evitar cadastro
 * no lugar errado; por isso o diálogo não tem escolha de papéis.
 */
@Component({
    selector: 'app-usuarios-page',
    imports: [Teclado, HistoricoUsuario, 
        DatePipe,
        ReactiveFormsModule,
        TableModule,
        TabelaResponsiva,
        ButtonModule,
        InputTextModule,
        SelectModule,
        DialogModule,
        ToggleSwitchModule,
        PasswordModule,
        InputMaskModule,
        TagModule,
        TooltipModule,
        MessageModule,
        IconFieldModule,
        InputIconModule,
        PageHeader,
        TelefoneInput,
        TelefonePipe
    ],
    template: `
        <app-page-header [titulo]="tela().titulo" [subtitulo]="tela().subtitulo">
            @if (pode().criar) {
                <p-button [label]="tela().novo" icon="pi pi-user-plus" (onClick)="abrir(null)" />
            }
        </app-page-header>
        <div class="card">
            <div class="flex flex-col sm:flex-row gap-3 mb-4">
                <p-iconfield class="flex-1">
                    <p-inputicon class="pi pi-search" />
                    <input pInputText [formControl]="busca" appTeclado="busca" [placeholder]="tela().busca" class="w-full" [attr.aria-label]="tela().busca" />
                </p-iconfield>
            </div>
            <p-table
                appTabelaResponsiva
                [value]="pagina().content"
                [lazy]="true"
                [paginator]="true"
                [rows]="20"
                [totalRecords]="pagina().totalElements"
                [loading]="carregando()"
                (onLazyLoad)="carregar($event)"
                dataKey="id"
                [tableStyle]="{ 'min-width': '50rem' }"
            >
                <ng-template #header>
                    <tr>
                        <th scope="col">Nome</th>
                        <th scope="col">{{ anunciantes() ? 'Tipo' : 'Telefone' }}</th>
                        <th scope="col">Situação</th>
                        <th scope="col">Último acesso</th>
                        <th scope="col"><span class="sr-only">Ações</span></th>
                    </tr>
                </ng-template>
                <ng-template #body let-u>
                    <tr>
                        <td>
                            <div class="font-semibold">{{ u.nome }}</div>
                            <div class="text-sm text-muted-color">{{ u.email }}{{ u.creci ? ' · CRECI ' + u.creci : '' }}</div>
                        </td>
                        <td>
                            @if (anunciantes()) {
                                <p-tag [value]="u.tipoAnunciante === 'IMOBILIARIA' ? 'Imobiliária' : 'Corretor'" [icon]="u.tipoAnunciante === 'IMOBILIARIA' ? 'pi pi-building' : 'pi pi-id-card'" severity="info" />
                            } @else {
                                {{ u.telefone ? (u.telefone | telefone) : '—' }}
                            }
                        </td>
                        <td><p-tag [value]="u.ativo ? 'Ativo' : 'Desativado'" [severity]="u.ativo ? 'success' : 'warn'" /></td>
                        <td>{{ u.ultimoAcesso ? (u.ultimoAcesso | date: 'dd/MM/yy HH:mm') : '—' }}</td>
                        <td class="text-right whitespace-nowrap">
                            @if (pode().abrir) {
                                <p-button
                                    [icon]="pode().editar ? 'pi pi-pencil' : 'pi pi-eye'"
                                    [text]="true"
                                    [rounded]="true"
                                    (onClick)="abrir(u)"
                                    [ariaLabel]="(pode().editar ? 'Editar ' : 'Abrir ') + u.nome"
                                    [pTooltip]="pode().editar ? 'Editar cadastro' : 'Abrir cadastro'"
                                    tooltipPosition="top"
                                />
                            }
                            @if (pode().abrir) {
                                <p-button icon="pi pi-history" [text]="true" [rounded]="true" (onClick)="historicoDe.set(u)" [ariaLabel]="'Histórico de ' + u.nome" pTooltip="Histórico da conta" tooltipPosition="top" />
                            }
                            @if (pode().desativar && u.ativo && u.id !== meuId) {
                                <p-button icon="pi pi-ban" severity="danger" [text]="true" [rounded]="true" (onClick)="desativar(u)" [ariaLabel]="'Desativar ' + u.nome" pTooltip="Desativar conta (bloqueia o acesso)" tooltipPosition="top" />
                            }
                            @if (pode().excluir && u.id !== meuId) {
                                <p-button
                                    icon="pi pi-trash"
                                    severity="danger"
                                    [text]="true"
                                    [rounded]="true"
                                    (onClick)="pedirExclusao(u)"
                                    [ariaLabel]="'Excluir definitivamente ' + u.nome"
                                    pTooltip="Excluir definitivamente e apagar os dados (LGPD)"
                                    tooltipPosition="top"
                                />
                            }
                        </td>
                    </tr>
                </ng-template>
            </p-table>
        </div>

        <p-dialog [blockScroll]="true" [visible]="dialogo()" (visibleChange)="dialogo.set($event)" [modal]="true" [header]="editando() ? 'Editar ' + tela().singular : tela().novo" [style]="{ width: '34rem' }" [breakpoints]="{ '575px': '95vw' }">
            <form [formGroup]="form" (ngSubmit)="salvar()" class="flex flex-col gap-4" id="form-usuario">
                <div class="flex flex-col gap-2">
                    <label for="us-nome">Nome</label>
                    <input pInputText id="us-nome" appTeclado="nome" autocomplete="off" formControlName="nome" />
                </div>
                <div class="flex flex-col gap-2">
                    <label for="us-email">E-mail</label>
                    <input pInputText id="us-email" appTeclado="email" autocomplete="off" type="email" formControlName="email" />
                </div>
                <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div class="flex flex-col gap-2">
                        <label for="us-tel">Telefone</label>
                        <app-telefone-input inputId="us-tel" formControlName="telefone" />
                    </div>
                    @if (anunciantes()) {
                        <div class="flex flex-col gap-2">
                            <label for="us-creci">CRECI</label>
                            <input pInputText id="us-creci" appTeclado="codigo" formControlName="creci" />
                        </div>
                    } @else if (tipoConta() === 'CLIENTE') {
                        <div class="flex flex-col gap-2">
                            <label for="us-doc">CPF <span class="text-muted-color font-normal">(opcional)</span></label>
                            <p-inputmask
                                inputId="us-doc"
                                formControlName="documento"
                                mask="999.999.999-99"
                                [unmask]="true"
                                [autoClear]="false"
                                appTeclado="numerico"
                                [fluid]="true"
                                [invalid]="docInvalido()"
                                [attr.aria-describedby]="docInvalido() ? 'us-doc-erro' : null"
                            />
                            @if (docInvalido()) {
                                <small id="us-doc-erro" class="text-red-600 dark:text-red-400">{{ erroDoc() }}</small>
                            }
                        </div>
                    }
                </div>
                @if (anunciantes()) {
                    <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div class="flex flex-col gap-2">
                            <label for="us-tipo">Tipo de usuário</label>
                            <p-select inputId="us-tipo" [options]="tiposAnunciante" optionLabel="label" optionValue="value" formControlName="tipoAnunciante" />
                        </div>
                        <div class="flex flex-col gap-2">
                            <label for="us-doc">{{ ehImobiliaria() ? 'CNPJ' : 'CPF' }}</label>
                            <p-inputmask
                                inputId="us-doc"
                                formControlName="documento"
                                [mask]="ehImobiliaria() ? '99.999.999/9999-99' : '999.999.999-99'"
                                [unmask]="true"
                                [autoClear]="false"
                                appTeclado="numerico"
                                [fluid]="true"
                                [invalid]="docInvalido()"
                                [attr.aria-describedby]="docInvalido() ? 'us-doc-erro' : null"
                            />
                            @if (docInvalido()) {
                                <small id="us-doc-erro" class="text-red-600 dark:text-red-400">{{ erroDoc() }}</small>
                            }
                        </div>
                    </div>
                }
                <label class="flex items-center gap-2"><p-toggleswitch formControlName="ativo" inputId="us-ativo" /> Conta ativa</label>
                @if (!editando() || pode().senha) {
                    <div class="flex flex-col gap-2">
                        <label for="us-senha">{{ editando() ? 'Nova senha (deixe vazio para manter)' : 'Senha inicial' }}</label>
                        <p-password inputId="us-senha" appTeclado="senha" formControlName="senha" [toggleMask]="true" [feedback]="false" [fluid]="true" autocomplete="new-password" />
                    </div>
                }
                @if (editando() && !pode().editar) {
                    <p class="text-xs text-muted-color m-0"><i class="pi pi-lock mr-1" aria-hidden="true"></i>Você não tem permissão para editar os dados desta conta{{ pode().senha || pode().desativar ? '; só o que está liberado pode ser alterado' : '' }}.</p>
                }
            </form>
            <ng-template #footer>
                <p-button label="Cancelar" severity="secondary" [text]="true" (onClick)="dialogo.set(false)" />
                @if (!editando() || pode().editar || pode().senha || pode().desativar) {
                    <p-button label="Salvar" icon="pi pi-check" (onClick)="salvar()" [loading]="salvando()" />
                }
            </ng-template>
        </p-dialog>

        <!-- Histórico da conta (auditoria) -->
        <p-dialog [blockScroll]="true" [visible]="!!historicoDe()" (visibleChange)="!$event && historicoDe.set(null)" [modal]="true" [header]="'Histórico: ' + (historicoDe()?.nome ?? '')" [style]="{ width: '64rem' }" [breakpoints]="{ '1199px': '90vw', '575px': '98vw' }">
            @if (historicoDe(); as h) {
                <app-historico-usuario [usuarioId]="h.id" />
            }
        </p-dialog>

        <p-dialog [blockScroll]="true" [visible]="!!excluindo()" (visibleChange)="!$event && fecharExclusao()" [modal]="true" header="Excluir usuário definitivamente" [style]="{ width: '34rem' }" [breakpoints]="{ '575px': '95vw' }">
            @if (excluindo(); as u) {
                <div class="flex flex-col gap-4">
                    <p-message severity="error" icon="pi pi-exclamation-triangle">Esta ação não pode ser desfeita.</p-message>
                    <p class="m-0">
                        Vão ser apagados a conta de <strong>{{ u.nome }}</strong> e todos os dados dela: anúncios (com fotos, contatos recebidos e denúncias), contatos enviados, favoritos, tokens de API, notificações, aceites de termos, foto e capa
                        do perfil.
                    </p>
                    <p class="m-0 text-sm text-muted-color">
                        As denúncias que a pessoa fez contra anúncios de outros continuam no histórico de moderação, sem identificar quem denunciou. Para só bloquear o acesso e manter os dados, use <strong>Desativar</strong>.
                    </p>
                    <div class="flex flex-col gap-2">
                        <label for="us-exc-email"
                            >Para confirmar, digite o e-mail <strong>{{ u.email }}</strong></label
                        >
                        <input pInputText id="us-exc-email" appTeclado="email" type="email" autocomplete="off" [value]="confirmacaoExclusao()" (input)="confirmacaoExclusao.set($any($event.target).value)" />
                    </div>
                </div>
            }
            <ng-template #footer>
                <p-button label="Cancelar" severity="secondary" [text]="true" (onClick)="fecharExclusao()" />
                <p-button label="Excluir definitivamente" icon="pi pi-trash" severity="danger" [disabled]="!podeExcluir()" [loading]="apagando()" (onClick)="excluirDefinitivo()" />
            </ng-template>
        </p-dialog>
    `
})
export class UsuariosPage {
    private admin = inject(AdminService);
    private msg = inject(MessageService);
    private confirm = inject(ConfirmationService);
    private fb = inject(NonNullableFormBuilder);
    private router = inject(Router);
    private config = inject(ConfigService);
    private auth = inject(AuthService);
    meuId = this.auth.usuario()?.id;

    /** Tipo de conta desta tela (data da rota). */
    tipoConta = input<TipoConta>('CLIENTE');
    tela = computed(() => TELAS[this.tipoConta()]);
    anunciantes = computed(() => this.tipoConta() === 'ANUNCIANTE');
    /** O que o administrador logado pode fazer com este tipo de conta (o backend confere de novo). */
    pode = computed(() => {
        const prefixo = PREFIXO[this.tipoConta()];
        const tem = (acao: string) => this.auth.tem(`${prefixo}_${acao}` as Permissao);
        const editar = tem('UPDATE');
        const senha = tem('PASS');
        const desativar = tem('DISABLE');

        return { criar: tem('CREATE'), editar, senha, desativar, excluir: tem('DELETE'), abrir: tem('LIST') && (this.tipoConta() === 'ADMIN' || editar || senha || desativar) };
    });
    busca = new FormControl('');

    pagina = signal<PageResponse<Usuario>>({ content: [], page: 0, size: 20, totalElements: 0, totalPages: 0 });
    carregando = signal(false);
    dialogo = signal(false);
    editando = signal<Usuario | null>(null);
    salvando = signal(false);
    /** Usuário na confirmação de exclusão definitiva (LGPD). */
    excluindo = signal<Usuario | null>(null);
    /** Conta com o histórico (auditoria) aberto. */
    historicoDe = signal<Usuario | null>(null);
    confirmacaoExclusao = signal('');
    apagando = signal(false);
    /** Só libera o botão com o e-mail digitado igual ao da conta. */
    podeExcluir = computed(() => !!this.excluindo() && this.confirmacaoExclusao().trim().toLowerCase() === this.excluindo()!.email.toLowerCase());
    private ultimo: TableLazyLoadEvent = { first: 0, rows: 20 };

    form = this.fb.group({
        nome: ['', Validators.required],
        email: ['', [Validators.required, Validators.email]],
        telefone: [''],
        creci: [''],
        ativo: [true],
        senha: [''],
        tipoAnunciante: this.fb.control<TipoAnunciante>('CORRETOR'),
        documento: ['', (c: AbstractControl) => this.validarDocumento(c)]
    });

    tiposAnunciante: { value: TipoAnunciante; label: string }[] = [
        { value: 'CORRETOR', label: 'Corretor (CPF)' },
        { value: 'IMOBILIARIA', label: 'Imobiliária (CNPJ)' }
    ];
    private valores = toSignal(this.form.valueChanges);
    /** CNPJ só para imobiliária; nas outras telas o documento é sempre CPF. */
    ehImobiliaria = computed(() => (this.valores(), this.anunciantes() && this.form.controls.tipoAnunciante.value === 'IMOBILIARIA'));

    constructor() {
        effect(() => this.config.definirTitulo(this.tela().titulo));
        // CPF e CNPJ têm máscaras de tamanhos diferentes: ao trocar o tipo, o campo começa do zero
        this.form.controls.tipoAnunciante.valueChanges.subscribe(() => {
            const doc = this.form.controls.documento;
            if (this.form.controls.tipoAnunciante.dirty) doc.reset('');
            doc.updateValueAndValidity();
        });
        this.busca.valueChanges.pipe(debounceTime(350)).subscribe(() => this.carregar({ ...this.ultimo, first: 0 }));
    }

    /** Opcional (vazio apaga); o gravado sem mudança não é revalidado. */
    private validarDocumento(c: AbstractControl): ValidationErrors | null {
        const d = digitos(c.value);
        if (!d || !this.form) return null;
        const tipo = this.form.controls.tipoAnunciante.value;
        const u = this.editando();
        if (u && d === u.documento && tipo === (u.tipoAnunciante ?? 'CORRETOR')) return null;
        const imobiliaria = this.anunciantes() && tipo === 'IMOBILIARIA';
        if (d.length < (imobiliaria ? 14 : 11)) return { incompleto: true };
        return documentoValido(d, imobiliaria) ? null : { documento: true };
    }

    docInvalido() {
        const c = this.form.controls.documento;
        return c.invalid && (c.touched || c.dirty);
    }

    erroDoc() {
        return erroDocumento(this.form.controls.documento.errors, this.ehImobiliaria());
    }

    carregar(e: TableLazyLoadEvent) {
        this.ultimo = e;
        const rows = e.rows ?? 20;
        this.carregando.set(true);
        this.admin.usuarios(this.busca.value || null, this.tipoConta(), Math.floor((e.first ?? 0) / rows), rows).subscribe({
            next: (p) => {
                this.pagina.set(p);
                this.carregando.set(false);
            },
            error: (err) => {
                this.carregando.set(false);
                this.msg.add({ severity: 'error', summary: 'Erro', detail: mensagemErro(err) });
            }
        });
    }

    abrir(u: Usuario | null) {
        // administrador tem página própria
        if (this.tipoConta() === 'ADMIN') {
            void this.router.navigate(['/admin/usuarios/administradores', u ? u.id : 'novo']);
            return;
        }
        this.editando.set(u);
        this.form.reset({
            nome: u?.nome ?? '',
            email: u?.email ?? '',
            telefone: u?.telefone ?? '',
            creci: u?.creci ?? '',
            ativo: u?.ativo ?? true,
            senha: '',
            tipoAnunciante: u?.tipoAnunciante === 'IMOBILIARIA' ? 'IMOBILIARIA' : 'CORRETOR',
            documento: u?.documento ?? ''
        });
        // cada parte com a sua permissão: dados, senha e situação
        const p = this.pode();
        const dados = ['nome', 'email', 'telefone', 'creci', 'tipoAnunciante', 'documento'] as const;
        for (const k of dados) {
            if (u && !p.editar) this.form.controls[k].disable({ emitEvent: false });
            else this.form.controls[k].enable({ emitEvent: false });
        }
        if (u && (!p.desativar || u.id === this.meuId)) this.form.controls.ativo.disable({ emitEvent: false });
        else this.form.controls.ativo.enable({ emitEvent: false });
        this.dialogo.set(true);
    }

    salvar() {
        const v = this.form.getRawValue();
        const u = this.editando();
        const c = this.form.controls;
        // CPF/CNPJ: anunciante (obrigatório conforme o tipo) e cliente (CPF opcional); admin não tem o campo
        const tela = this.tipoConta();
        const docInvalido = tela !== 'ADMIN' && c.documento.invalid;
        if (c.nome.invalid || c.email.invalid || docInvalido || (!u && v.senha.length < 8) || (v.senha && v.senha.length < 8)) {
            this.form.markAllAsTouched();
            this.msg.add({ severity: 'warn', summary: 'Confira os dados', detail: docInvalido ? (this.erroDoc() ?? '') : 'Nome, e-mail válido e senha com pelo menos 8 caracteres.' });
            return;
        }
        // o tipo de conta é o da tela (administradores são editados na página própria: AdministradorEdicaoPage)
        const papeis: Perfil[] = [PAPEL[tela]];
        const dto = {
            nome: v.nome,
            email: v.email,
            telefone: v.telefone || null,
            creci: tela === 'ANUNCIANTE' ? v.creci || null : null,
            papeis,
            ativo: v.ativo,
            senha: v.senha || null,
            tipoAnunciante: tela === 'ANUNCIANTE' ? v.tipoAnunciante : null,
            documento: digitos(v.documento) || null
        };
        this.salvando.set(true);
        (u ? this.admin.atualizarUsuario(u.id, dto) : this.admin.criarUsuario(dto)).subscribe({
            next: () => {
                this.salvando.set(false);
                this.dialogo.set(false);
                this.msg.add({ severity: 'success', summary: 'Cadastro salvo', detail: v.nome });
                this.carregar(this.ultimo);
            },
            error: (e) => {
                this.salvando.set(false);
                this.msg.add({ severity: 'error', summary: 'Não foi possível salvar', detail: mensagemErro(e) });
            }
        });
    }

    pedirExclusao(u: Usuario) {
        this.confirmacaoExclusao.set('');
        this.excluindo.set(u);
    }

    fecharExclusao() {
        if (!this.apagando()) this.excluindo.set(null);
    }

    excluirDefinitivo() {
        const u = this.excluindo();
        if (!u || !this.podeExcluir()) return;
        this.apagando.set(true);
        this.admin.excluirUsuarioDefinitivo(u.id).subscribe({
            next: () => {
                this.apagando.set(false);
                this.excluindo.set(null);
                this.msg.add({ severity: 'success', summary: 'Usuário excluído', detail: `A conta de ${u.nome} e os dados dela foram apagados.` });
                this.carregar(this.ultimo);
            },
            error: (e) => {
                this.apagando.set(false);
                this.msg.add({ severity: 'error', summary: 'Não foi possível excluir', detail: mensagemErro(e) });
            }
        });
    }

    desativar(u: Usuario) {
        this.confirm.confirm({
            header: 'Desativar usuário',
            message: `${u.nome} não poderá mais entrar. Os anúncios e o histórico são mantidos.`,
            acceptButtonProps: { label: 'Desativar', severity: 'danger' },
            rejectButtonProps: { label: 'Cancelar', severity: 'secondary', outlined: true },
            accept: () =>
                this.admin.desativarUsuario(u.id).subscribe({
                    next: () => this.carregar(this.ultimo),
                    error: (e) => this.msg.add({ severity: 'error', summary: 'Erro', detail: mensagemErro(e) })
                })
        });
    }
}
