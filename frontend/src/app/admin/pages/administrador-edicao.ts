import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { PasswordModule } from 'primeng/password';
import { ToggleSwitchModule } from 'primeng/toggleswitch';
import { MessageModule } from 'primeng/message';
import { TagModule } from 'primeng/tag';
import { MessageService } from 'primeng/api';
import { Perfil, TipoAnunciante, Usuario } from '@/app/core/models/models';
import { AdminService } from '@/app/core/services/conta.service';
import { AuthService } from '@/app/core/services/auth.service';
import { ConfigService } from '@/app/core/services/config.service';
import { mensagemErro } from '@/app/core/services/api.service';
import { PageHeader } from '@/app/shared/components/page-header';
import { TelefoneInput } from '@/app/shared/components/telefone-input';
import { Teclado } from '@/app/shared/directives/teclado';

const LISTA = '/admin/usuarios/administradores';

/**
 * Cadastro e edição de um administrador em página própria (/admin/usuarios/administradores/novo e /:id).
 * É aqui que entram, depois, as permissões do administrador.
 */
@Component({
    selector: 'app-administrador-edicao-page',
    imports: [DatePipe, ReactiveFormsModule, RouterLink, ButtonModule, InputTextModule, PasswordModule, ToggleSwitchModule, MessageModule, TagModule, PageHeader, TelefoneInput, Teclado],
    template: `
        <nav aria-label="Caminho" class="text-sm text-muted-color mb-3 flex items-center gap-2">
            <a [routerLink]="lista" class="hover:text-primary hover:underline">Administradores</a>
            <i class="pi pi-angle-right text-xs" aria-hidden="true"></i>
            <span aria-current="page">{{ novo() ? 'Novo administrador' : 'Editar' }}</span>
        </nav>

        <app-page-header [titulo]="novo() ? 'Novo administrador' : atual()?.nome || 'Administrador'" [subtitulo]="novo() ? 'A conta criada aqui tem acesso à administração do site.' : null">
            <p-button label="Cancelar" severity="secondary" [text]="true" [routerLink]="lista" />
            <p-button label="Salvar" icon="pi pi-check" type="submit" form="form-administrador" [loading]="salvando()" [disabled]="carregando()" />
        </app-page-header>

        @if (erroCarga()) {
            <p-message severity="error" icon="pi pi-exclamation-triangle">{{ erroCarga() }}</p-message>
        } @else {
            <form [formGroup]="form" (ngSubmit)="salvar()" id="form-administrador" class="grid grid-cols-12 gap-6" novalidate>
                <section class="card col-span-12 lg:col-span-8 !mb-0" aria-labelledby="adm-dados">
                    <h2 id="adm-dados" class="text-lg font-semibold mt-0 mb-4">Dados da conta</h2>
                    <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div class="flex flex-col gap-2 sm:col-span-2">
                            <label for="adm-nome">Nome <span class="text-red-600 dark:text-red-400" aria-hidden="true">*</span></label>
                            <input
                                pInputText
                                id="adm-nome"
                                appTeclado="nome"
                                autocomplete="off"
                                formControlName="nome"
                                maxlength="120"
                                aria-required="true"
                                [attr.aria-invalid]="invalido('nome')"
                                [attr.aria-describedby]="invalido('nome') ? 'adm-nome-erro' : null"
                            />
                            @if (invalido('nome')) {
                                <small id="adm-nome-erro" class="text-red-600 dark:text-red-400">Informe o nome.</small>
                            }
                        </div>
                        <div class="flex flex-col gap-2">
                            <label for="adm-email">E-mail de acesso <span class="text-red-600 dark:text-red-400" aria-hidden="true">*</span></label>
                            <input
                                pInputText
                                id="adm-email"
                                type="email"
                                appTeclado="email"
                                autocomplete="off"
                                formControlName="email"
                                maxlength="160"
                                aria-required="true"
                                [attr.aria-invalid]="invalido('email')"
                                [attr.aria-describedby]="invalido('email') ? 'adm-email-erro' : null"
                            />
                            @if (invalido('email')) {
                                <small id="adm-email-erro" class="text-red-600 dark:text-red-400">Informe um e-mail válido.</small>
                            }
                        </div>
                        <div class="flex flex-col gap-2">
                            <label for="adm-tel">Telefone</label>
                            <app-telefone-input inputId="adm-tel" formControlName="telefone" />
                        </div>
                    </div>
                </section>

                <aside class="col-span-12 lg:col-span-4 flex flex-col gap-6">
                    <section class="card !mb-0" aria-labelledby="adm-situacao">
                        <h2 id="adm-situacao" class="text-lg font-semibold mt-0 mb-4">Situação</h2>
                        <label class="flex items-center gap-2" for="adm-ativo"><p-toggleswitch formControlName="ativo" inputId="adm-ativo" /> Conta ativa</label>
                        @if (souEu()) {
                            <p class="text-xs text-muted-color mt-2 mb-0">É a sua conta: você não pode desativá-la.</p>
                        }
                        @if (atual(); as a) {
                            <dl class="mt-4 mb-0 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
                                <dt class="text-muted-color">Criada em</dt>
                                <dd class="m-0">{{ a.criadoEm | date: 'dd/MM/yyyy' }}</dd>
                                <dt class="text-muted-color">Último acesso</dt>
                                <dd class="m-0">{{ a.ultimoAcesso ? (a.ultimoAcesso | date: 'dd/MM/yy HH:mm') : '—' }}</dd>
                            </dl>
                        }
                    </section>
                    <section class="card !mb-0" aria-labelledby="adm-senha-titulo">
                        <h2 id="adm-senha-titulo" class="text-lg font-semibold mt-0 mb-4">{{ novo() ? 'Senha inicial' : 'Trocar senha' }}</h2>
                        <div class="flex flex-col gap-2">
                            <label for="adm-senha"
                                >{{ novo() ? 'Senha inicial' : 'Nova senha' }}
                                @if (novo()) {
                                    <span class="text-red-600 dark:text-red-400" aria-hidden="true">*</span>
                                }
                            </label>
                            <p-password inputId="adm-senha" appTeclado="senha" formControlName="senha" [toggleMask]="true" [feedback]="false" [fluid]="true" autocomplete="new-password" [invalid]="invalido('senha')" />
                            <small [class]="invalido('senha') ? 'text-red-600 dark:text-red-400' : 'text-muted-color'">{{ novo() ? 'Mínimo de 8 caracteres.' : 'Deixe vazio para manter a senha atual. Mínimo de 8 caracteres.' }}</small>
                        </div>
                    </section>
                </aside>
            </form>
        }
    `
})
export class AdministradorEdicaoPage implements OnInit {
    private admin = inject(AdminService);
    private router = inject(Router);
    private msg = inject(MessageService);
    private fb = inject(NonNullableFormBuilder);
    private meuId = inject(AuthService).usuario()?.id;

    /** Parâmetro da rota (ausente em /novo). */
    id = input<string>();
    readonly lista = LISTA;

    novo = computed(() => !this.id());
    atual = signal<Usuario | null>(null);
    carregando = signal(false);
    salvando = signal(false);
    erroCarga = signal<string | null>(null);
    souEu = computed(() => !!this.atual() && this.atual()!.id === this.meuId);
    private tentou = signal(false);

    form = this.fb.group({
        nome: ['', Validators.required],
        email: ['', [Validators.required, Validators.email]],
        telefone: [''],
        ativo: [true],
        senha: ['']
    });

    constructor() {
        inject(ConfigService).definirTitulo('Administrador');
    }

    ngOnInit() {
        const id = Number(this.id());
        if (!this.id()) return;
        if (!Number.isInteger(id)) {
            this.erroCarga.set('Administrador não encontrado.');
            return;
        }
        this.carregando.set(true);
        this.admin.usuario(id).subscribe({
            next: (u) => {
                this.carregando.set(false);
                if (!u.papeis.includes('ADMIN')) {
                    // conta de outro tipo: é editada na tela dela
                    void this.router.navigateByUrl(u.papeis.includes('CORRETOR') ? '/admin/usuarios/anunciantes' : '/admin/usuarios/clientes');
                    return;
                }
                this.atual.set(u);
                this.form.reset({ nome: u.nome, email: u.email, telefone: u.telefone ?? '', ativo: u.ativo, senha: '' });
                if (u.id === this.meuId) this.form.controls.ativo.disable();
            },
            error: (e) => {
                this.carregando.set(false);
                this.erroCarga.set(mensagemErro(e, 'Administrador não encontrado.'));
            }
        });
    }

    invalido(campo: 'nome' | 'email' | 'senha'): boolean {
        const c = this.form.controls[campo];
        if (campo === 'senha') {
            const s = c.value;
            const ruim = this.novo() ? s.length < 8 : !!s && s.length < 8;
            return ruim && (c.touched || this.tentou());
        }
        return c.invalid && (c.touched || this.tentou());
    }

    salvar() {
        this.tentou.set(true);
        if (this.form.invalid || this.invalidoSenha()) {
            this.form.markAllAsTouched();
            document.querySelector<HTMLElement>('#form-administrador [aria-invalid="true"], #form-administrador .ng-invalid input')?.focus();
            return;
        }
        const v = this.form.getRawValue();
        const u = this.atual();
        // mantém os papéis que a conta já tinha (ex.: também corretor) e CRECI/documento, que não aparecem aqui
        const papeis: Perfil[] = Array.from(new Set<Perfil>([...(u?.papeis ?? []), 'ADMIN']));
        const dto = {
            nome: v.nome.trim(),
            email: v.email.trim(),
            telefone: v.telefone || null,
            creci: u?.creci ?? null,
            papeis,
            ativo: u?.id === this.meuId ? true : v.ativo,
            senha: v.senha || null,
            tipoAnunciante: (u?.tipoAnunciante as TipoAnunciante | null) ?? null,
            documento: u?.documento ?? null
        };
        this.salvando.set(true);
        (u ? this.admin.atualizarUsuario(u.id, dto) : this.admin.criarUsuario(dto)).subscribe({
            next: () => {
                this.salvando.set(false);
                this.msg.add({ severity: 'success', summary: 'Administrador salvo', detail: dto.nome });
                void this.router.navigateByUrl(LISTA);
            },
            error: (e) => {
                this.salvando.set(false);
                this.msg.add({ severity: 'error', summary: 'Não foi possível salvar', detail: mensagemErro(e) });
            }
        });
    }

    private invalidoSenha(): boolean {
        const s = this.form.controls.senha.value;
        return this.novo() ? s.length < 8 : !!s && s.length < 8;
    }
}
