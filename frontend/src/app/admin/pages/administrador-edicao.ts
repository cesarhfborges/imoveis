import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { toSignal } from '@angular/core/rxjs-interop';
import { AbstractControl, FormsModule, NonNullableFormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { InputMaskModule } from 'primeng/inputmask';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
import { PasswordModule } from 'primeng/password';
import { SelectModule } from 'primeng/select';
import { TextareaModule } from 'primeng/textarea';
import { ToggleSwitchModule } from 'primeng/toggleswitch';
import { CheckboxModule } from 'primeng/checkbox';
import { TabsModule } from 'primeng/tabs';
import { TooltipModule } from 'primeng/tooltip';
import { MessageModule } from 'primeng/message';
import { TagModule } from 'primeng/tag';
import { MessageService } from 'primeng/api';
import { HistoricoUsuario } from '@/app/admin/components/historico-usuario';
import { DadosAdicionaisUsuario, Permissao, Perfil, TipoAnunciante, UFS, Usuario, UsuarioAdminForm } from '@/app/core/models/models';
import { GrupoPermissoes, SECOES_PERMISSOES, rotuloPermissao } from '@/app/core/models/permissoes';
import { AdminService } from '@/app/core/services/conta.service';
import { AuthService } from '@/app/core/services/auth.service';
import { ConfigService } from '@/app/core/services/config.service';
import { BrasilApiService } from '@/app/core/services/brasil-api.service';
import { mensagemErro } from '@/app/core/services/api.service';
import { digitos } from '@/app/core/pipes/formatos';
import { documentoValido } from '@/app/core/pipes/documentos';
import { PageHeader } from '@/app/shared/components/page-header';
import { TelefoneInput } from '@/app/shared/components/telefone-input';
import { ImageUpload } from '@/app/shared/components/image-upload';
import { RECORTES } from '@/app/shared/components/image-editor';
import { iniciaisDe } from '@/app/shared/components/avatar';
import { Teclado } from '@/app/shared/directives/teclado';

const LISTA = '/admin/usuarios/administradores';

/**
 * Cadastro e edição de um administrador (/admin/usuarios/administradores/novo e /:id), em duas abas:
 * informações pessoais e permissões. Cada parte segue a permissão de quem edita (ADMINS_UPDATE, ADMINS_PASS,
 * ADMINS_DISABLE, ADMINS_PERMISSIONS); o backend confere tudo de novo, inclusive as travas (ninguém altera as próprias
 * permissões, só se concede o que se tem, nunca fica sem um administrador com acesso total).
 */
@Component({
    selector: 'app-administrador-edicao-page',
    imports: [
        HistoricoUsuario,
        DatePipe,
        FormsModule,
        ReactiveFormsModule,
        RouterLink,
        ButtonModule,
        InputTextModule,
        InputMaskModule,
        InputGroupModule,
        InputGroupAddonModule,
        PasswordModule,
        SelectModule,
        TextareaModule,
        ToggleSwitchModule,
        CheckboxModule,
        TabsModule,
        TooltipModule,
        MessageModule,
        TagModule,
        PageHeader,
        TelefoneInput,
        ImageUpload,
        Teclado
    ],
    template: `
        <nav aria-label="Caminho" class="text-sm text-muted-color mb-3 flex items-center gap-2">
            <a [routerLink]="lista" class="hover:text-primary hover:underline">Administradores</a>
            <i class="pi pi-angle-right text-xs" aria-hidden="true"></i>
            <span aria-current="page">{{ novo() ? 'Novo administrador' : 'Editar' }}</span>
        </nav>

        <app-page-header [titulo]="novo() ? 'Novo administrador' : atual()?.nome || 'Administrador'" [subtitulo]="subtitulo()">
            <p-button label="Cancelar" severity="secondary" [text]="true" [routerLink]="lista" />
            @if (podeSalvar()) {
                <!-- p-button não repassa o atributo form ao <button>: envia pelo clique -->
                <p-button label="Salvar" icon="pi pi-check" (onClick)="salvar()" [loading]="salvando()" [disabled]="carregando()" />
            }
        </app-page-header>

        @if (erroCarga()) {
            <p-message severity="error" icon="pi pi-exclamation-triangle">{{ erroCarga() }}</p-message>
        } @else {
            <form [formGroup]="form" (ngSubmit)="salvar()" id="form-administrador" novalidate>
                <p-tabs [value]="aba()" (valueChange)="aba.set($any($event))">
                    <p-tablist>
                        <p-tab value="dados"><i class="pi pi-user mr-2" aria-hidden="true"></i>Informações pessoais</p-tab>
                        <p-tab value="permissoes">
                            <i class="pi pi-shield mr-2" aria-hidden="true"></i>Permissões
                            <p-tag class="ml-2" [value]="resumoPermissoes()" [severity]="acessoTotal() ? 'success' : 'secondary'" />
                        </p-tab>
                        @if (!novo()) {
                            <p-tab value="historico"><i class="pi pi-history mr-2" aria-hidden="true"></i>Histórico</p-tab>
                        }
                    </p-tablist>
                    <p-tabpanels>
                        <!-- ============================================ informações pessoais -->
                        <p-tabpanel value="dados">
                            @if (!novo() && !pode().editar) {
                                <p-message severity="secondary" icon="pi pi-lock" styleClass="mb-4">Você não tem permissão para editar os dados de administradores (ADMINS_UPDATE).</p-message>
                            }
                            <div class="adm">
                                <div class="adm__principal">
                                    <section class="card !mb-0" aria-labelledby="adm-ident">
                                        <h2 id="adm-ident" class="adm__titulo"><i class="pi pi-id-card" aria-hidden="true"></i>Identificação</h2>
                                        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                            <div class="flex flex-col gap-2 sm:col-span-2">
                                                <label for="adm-nome">Nome completo <span class="text-red-600 dark:text-red-400" aria-hidden="true">*</span></label>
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
                                                <label for="adm-cargo">Cargo ou função</label>
                                                <input pInputText id="adm-cargo" appTeclado="nome" autocomplete="off" formControlName="cargo" maxlength="80" placeholder="Ex.: Moderação, Suporte, Marketing" />
                                            </div>
                                            <div class="flex flex-col gap-2">
                                                <label for="adm-doc">{{ ehImobiliaria() ? 'CNPJ' : 'CPF' }}</label>
                                                <p-inputmask
                                                    inputId="adm-doc"
                                                    formControlName="documento"
                                                    [mask]="ehImobiliaria() ? '99.999.999/9999-99' : '999.999.999-99'"
                                                    [unmask]="true"
                                                    [autoClear]="false"
                                                    appTeclado="numerico"
                                                    [fluid]="true"
                                                    [invalid]="invalido('documento')"
                                                    [attr.aria-describedby]="invalido('documento') ? 'adm-doc-erro' : null"
                                                />
                                                @if (invalido('documento')) {
                                                    <small id="adm-doc-erro" class="text-red-600 dark:text-red-400">{{ ehImobiliaria() ? 'CNPJ inválido.' : 'CPF inválido.' }} Confira os números.</small>
                                                }
                                            </div>
                                        </div>
                                    </section>

                                    <section class="card !mb-0" aria-labelledby="adm-contato">
                                        <h2 id="adm-contato" class="adm__titulo"><i class="pi pi-phone" aria-hidden="true"></i>Acesso e contato</h2>
                                        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                            <div class="flex flex-col gap-2 sm:col-span-2">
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
                                                    aria-describedby="adm-email-dica"
                                                />
                                                <small id="adm-email-dica" [class]="invalido('email') ? 'text-red-600 dark:text-red-400' : 'text-muted-color'">
                                                    {{ invalido('email') ? 'Informe um e-mail válido.' : 'É com ele que a pessoa entra em /admin/login.' }}
                                                </small>
                                            </div>
                                            <div class="flex flex-col gap-2">
                                                <label for="adm-tel">Telefone</label>
                                                <app-telefone-input inputId="adm-tel" formControlName="telefone" />
                                            </div>
                                            <div class="flex flex-col gap-2">
                                                <label for="adm-whats">WhatsApp</label>
                                                <app-telefone-input inputId="adm-whats" formControlName="whatsapp" />
                                            </div>
                                            <div class="flex flex-col gap-2 sm:col-span-2">
                                                <label for="adm-email-contato">E-mail de contato</label>
                                                <input pInputText id="adm-email-contato" type="email" appTeclado="email" autocomplete="off" formControlName="emailContato" maxlength="160" aria-describedby="adm-email-contato-dica" />
                                                <small id="adm-email-contato-dica" [class]="invalido('emailContato') ? 'text-red-600 dark:text-red-400' : 'text-muted-color'">
                                                    {{ invalido('emailContato') ? 'Informe um e-mail válido.' : 'Opcional, se for diferente do e-mail de acesso.' }}
                                                </small>
                                            </div>
                                        </div>
                                    </section>

                                    <section class="card !mb-0" aria-labelledby="adm-end">
                                        <h2 id="adm-end" class="adm__titulo"><i class="pi pi-map-marker" aria-hidden="true"></i>Endereço</h2>
                                        <div class="grid grid-cols-1 gap-4 sm:grid-cols-6">
                                            <div class="flex flex-col gap-2 sm:col-span-2">
                                                <label for="adm-cep">CEP</label>
                                                <p-inputgroup>
                                                    <p-inputmask
                                                        inputId="adm-cep"
                                                        formControlName="cep"
                                                        mask="99.999-999"
                                                        [unmask]="true"
                                                        [autoClear]="false"
                                                        placeholder="00.000-000"
                                                        autocomplete="off"
                                                        appTeclado="numerico"
                                                        (keydown.enter)="$event.preventDefault(); buscarCep()"
                                                    />
                                                    <p-inputgroup-addon>
                                                        <p-button type="button" icon="pi pi-search" severity="secondary" ariaLabel="Buscar endereço pelo CEP" [loading]="buscandoCep()" [disabled]="form.controls.cep.disabled" (onClick)="buscarCep()" />
                                                    </p-inputgroup-addon>
                                                </p-inputgroup>
                                            </div>
                                            <div class="flex flex-col gap-2 sm:col-span-4">
                                                <label for="adm-logr">Logradouro</label>
                                                <input pInputText id="adm-logr" appTeclado="nome" autocomplete="off" formControlName="logradouro" maxlength="160" placeholder="Rua, quadra, conjunto…" />
                                            </div>
                                            <div class="flex flex-col gap-2 sm:col-span-2">
                                                <label for="adm-num">Número</label>
                                                <input pInputText id="adm-num" autocomplete="off" formControlName="numero" maxlength="20" />
                                            </div>
                                            <div class="flex flex-col gap-2 sm:col-span-4">
                                                <label for="adm-compl">Complemento</label>
                                                <input pInputText id="adm-compl" autocomplete="off" formControlName="complemento" maxlength="80" placeholder="Apartamento, bloco, sala…" />
                                            </div>
                                            <div class="flex flex-col gap-2 sm:col-span-2">
                                                <label for="adm-bairro">Bairro</label>
                                                <input pInputText id="adm-bairro" appTeclado="nome" autocomplete="off" formControlName="bairro" maxlength="80" />
                                            </div>
                                            <div class="flex flex-col gap-2 sm:col-span-3">
                                                <label for="adm-cidade">Cidade</label>
                                                <input pInputText id="adm-cidade" appTeclado="nome" autocomplete="off" formControlName="cidade" maxlength="80" />
                                            </div>
                                            <div class="flex flex-col gap-2 sm:col-span-1">
                                                <label for="adm-uf">UF</label>
                                                <p-select inputId="adm-uf" formControlName="uf" [options]="ufs" placeholder="UF" [showClear]="true" appendTo="body" />
                                            </div>
                                        </div>
                                    </section>

                                    <section class="card !mb-0" aria-labelledby="adm-obs">
                                        <h2 id="adm-obs" class="adm__titulo"><i class="pi pi-align-left" aria-hidden="true"></i>Observações</h2>
                                        <label for="adm-sobre" class="sr-only">Observações</label>
                                        <textarea pTextarea id="adm-sobre" formControlName="sobre" rows="4" maxlength="2000" class="w-full" aria-describedby="adm-sobre-dica"></textarea>
                                        <small id="adm-sobre-dica" class="text-muted-color">Anotações internas sobre este administrador. Só a administração vê.</small>
                                    </section>
                                </div>

                                <aside class="adm__lado">
                                    <section class="card !mb-0 flex flex-col items-center text-center gap-3" aria-label="Foto">
                                        <app-image-upload
                                            rotulo="Foto"
                                            formato="circulo"
                                            [vertical]="true"
                                            [iniciais]="iniciais()"
                                            [permitirUrl]="false"
                                            aceitar="image/png,image/jpeg,image/webp"
                                            dica="JPG, PNG ou WEBP · você enquadra a foto antes de enviar"
                                            [recorte]="recorteFoto"
                                            [url]="fotoUrl()"
                                            (urlChange)="mudarFoto($event)"
                                        />
                                        <div class="min-w-0 w-full">
                                            <div class="text-lg font-semibold truncate">{{ valores()?.nome || 'Nome' }}</div>
                                            <div class="text-sm text-muted-color truncate">{{ valores()?.cargo || 'Administrador' }}</div>
                                        </div>
                                    </section>

                                    <section class="card !mb-0" aria-labelledby="adm-situacao">
                                        <h2 id="adm-situacao" class="adm__titulo"><i class="pi pi-power-off" aria-hidden="true"></i>Situação</h2>
                                        <label class="flex items-center gap-2" for="adm-ativo"><p-toggleswitch formControlName="ativo" inputId="adm-ativo" /> Conta ativa</label>
                                        @if (souEu()) {
                                            <p class="text-xs text-muted-color mt-2 mb-0">É a sua conta: você não pode desativá-la.</p>
                                        } @else if (!novo() && !pode().desativar) {
                                            <p class="text-xs text-muted-color mt-2 mb-0">Sem permissão para desativar ou reativar (ADMINS_DISABLE).</p>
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

                                    @if (novo() || pode().senha) {
                                        <section class="card !mb-0" aria-labelledby="adm-senha-titulo">
                                            <h2 id="adm-senha-titulo" class="adm__titulo"><i class="pi pi-key" aria-hidden="true"></i>{{ novo() ? 'Senha inicial' : 'Trocar senha' }}</h2>
                                            <div class="flex flex-col gap-2">
                                                <label for="adm-senha"
                                                    >{{ novo() ? 'Senha inicial' : 'Nova senha' }}
                                                    @if (novo()) {
                                                        <span class="text-red-600 dark:text-red-400" aria-hidden="true">*</span>
                                                    }
                                                </label>
                                                <p-password inputId="adm-senha" appTeclado="senha" formControlName="senha" [toggleMask]="true" [feedback]="false" [fluid]="true" autocomplete="new-password" [invalid]="invalido('senha')" />
                                                <small [class]="invalido('senha') ? 'text-red-600 dark:text-red-400' : 'text-muted-color'">{{
                                                    novo() ? 'Mínimo de 8 caracteres.' : 'Deixe vazio para manter a senha atual. Mínimo de 8 caracteres.'
                                                }}</small>
                                            </div>
                                        </section>
                                    }
                                </aside>
                            </div>
                        </p-tabpanel>

                        <!-- ============================================ permissões -->
                        <p-tabpanel value="permissoes">
                            @if (motivoSomenteLeitura(); as motivo) {
                                <p-message severity="secondary" icon="pi pi-lock" styleClass="mb-4">{{ motivo }}</p-message>
                            }

                            <section class="card !mb-4 adm-total" [class.adm-total--ligado]="acessoTotal()" aria-labelledby="adm-total-titulo">
                                <div class="flex items-start gap-4">
                                    <p-toggleswitch inputId="adm-total" [formControl]="totalControle" ariaLabelledBy="adm-total-titulo" />
                                    <div class="min-w-0">
                                        <div class="flex flex-wrap items-center gap-2">
                                            <label for="adm-total" id="adm-total-titulo" class="font-semibold text-lg">Acesso total (Administrador)</label>
                                            <p-tag [value]="acessoTotal() ? 'Ligado' : 'Desligado'" [severity]="acessoTotal() ? 'success' : 'secondary'" />
                                        </div>
                                        <p id="adm-total-dica" class="text-sm text-muted-color m-0 mt-1">
                                            Libera tudo da administração, inclusive o que for criado no futuro, e permite conceder acesso total a outros. Só quem tem acesso total pode dar ou tirar esta opção.
                                        </p>
                                    </div>
                                </div>
                            </section>

                            @for (secao of secoes; track secao.titulo) {
                                <h2 class="text-base font-semibold text-muted-color uppercase tracking-wide mt-6 mb-3">{{ secao.titulo }}</h2>
                                <div class="adm-grupos">
                                    @for (g of secao.grupos; track g.id) {
                                        <!-- grupo sem <fieldset disabled>: ele desligaria também o botão de ajuda (tooltip) -->
                                        <div class="adm-grupo" [class.adm-grupo--travado]="acessoTotal() || somenteLeitura()" role="group" [attr.aria-label]="g.titulo">
                                            <div class="adm-grupo__topo">
                                                <p-checkbox
                                                    [binary]="true"
                                                    [inputId]="'grp-' + g.id"
                                                    [ngModel]="estadoGrupo(g) === 'todos'"
                                                    [indeterminate]="estadoGrupo(g) === 'alguns'"
                                                    (ngModelChange)="alternarGrupo(g, $event)"
                                                    [ngModelOptions]="{ standalone: true }"
                                                    [disabled]="acessoTotal() || somenteLeitura() || !podeGrupo(g)"
                                                />
                                                <label [for]="'grp-' + g.id" class="adm-grupo__titulo">
                                                    <i [class]="'pi ' + g.icone" aria-hidden="true"></i>
                                                    <span>{{ g.titulo }}</span>
                                                </label>
                                                <span class="adm-grupo__contagem" [class.adm-grupo__contagem--cheia]="estadoGrupo(g) === 'todos'">{{ contagem(g) }}</span>
                                            </div>
                                            <ul class="adm-grupo__itens">
                                                @for (i of g.itens; track i.permissao) {
                                                    <li class="adm-item">
                                                        <p-checkbox
                                                            [binary]="true"
                                                            [inputId]="'perm-' + i.permissao"
                                                            [ngModel]="marcada(i.permissao)"
                                                            (ngModelChange)="alternar(i.permissao, $event)"
                                                            [ngModelOptions]="{ standalone: true }"
                                                            [disabled]="acessoTotal() || somenteLeitura() || !minhas().has(i.permissao)"
                                                        />
                                                        <label [for]="'perm-' + i.permissao" class="adm-item__rotulo">{{ i.rotulo }}</label>
                                                        <button
                                                            type="button"
                                                            class="adm-item__ajuda"
                                                            [pTooltip]="dica(i.permissao, i.descricao)"
                                                            tooltipPosition="left"
                                                            tooltipEvent="both"
                                                            [attr.aria-label]="i.rotulo + ': ' + dica(i.permissao, i.descricao)"
                                                        >
                                                            <i class="pi pi-question-circle" aria-hidden="true"></i>
                                                        </button>
                                                    </li>
                                                }
                                            </ul>
                                        </div>
                                    }
                                </div>
                            }
                        </p-tabpanel>

                        <!-- ============================================ histórico -->
                        @if (!novo()) {
                            <p-tabpanel value="historico">
                                <section class="card !mb-0" aria-labelledby="adm-hist">
                                    <h2 id="adm-hist" class="adm__titulo"><i class="pi pi-history" aria-hidden="true"></i>Histórico da conta</h2>
                                    @if (atual(); as a) {
                                        <app-historico-usuario [usuarioId]="a.id" [versao]="versaoHistorico()" />
                                    }
                                </section>
                            </p-tabpanel>
                        }
                    </p-tabpanels>
                </p-tabs>
            </form>
        }
    `,
    styles: `
        .adm {
            display: grid;
            gap: 1.5rem;
            grid-template-columns: minmax(0, 1fr);
        }
        @media (min-width: 1024px) {
            .adm {
                grid-template-columns: minmax(0, 1fr) 20rem;
            }
        }
        .adm__principal,
        .adm__lado {
            display: flex;
            flex-direction: column;
            gap: 1.5rem;
            min-width: 0;
        }
        @media (min-width: 1024px) {
            .adm__lado {
                order: 2;
            }
        }
        .adm__titulo {
            display: flex;
            align-items: center;
            gap: 0.5rem;
            font-size: 1.05rem;
            font-weight: 600;
            margin: 0 0 1rem;
        }
        .adm__titulo .pi {
            color: var(--p-primary-color);
        }
        .adm-total--ligado {
            border: 1px solid var(--p-primary-color);
        }
        .adm-grupos {
            display: grid;
            gap: 1rem;
            grid-template-columns: repeat(auto-fill, minmax(min(100%, 19rem), 1fr));
            align-items: start;
        }
        .adm-grupo {
            min-width: 0;
            padding: 1rem 1rem 0.625rem;
            border: 1px solid var(--p-content-border-color);
            border-radius: var(--p-content-border-radius);
            background: var(--p-content-background);
        }
        .adm-grupo__titulo {
            flex: 1 1 auto;
            min-width: 0;
            display: flex;
            align-items: center;
            gap: 0.5rem;
            font-weight: 600;
            line-height: 1.3;
            cursor: pointer;
        }
        .adm-grupo__titulo .pi {
            flex: none;
            color: var(--p-primary-color);
        }
        .adm-grupo__titulo span {
            min-width: 0;
            overflow-wrap: anywhere;
        }
        .adm-grupo__contagem {
            flex: none;
            padding: 0.125rem 0.5rem;
            border-radius: 999px;
            font-size: 0.75rem;
            font-weight: 600;
            line-height: 1.25rem;
            white-space: nowrap;
            color: var(--p-text-muted-color);
            background: var(--p-content-hover-background);
        }
        .adm-grupo__contagem--cheia {
            color: var(--p-primary-contrast-color);
            background: var(--p-primary-color);
        }
        .adm-item__rotulo {
            flex: 1 1 auto;
            min-width: 0;
            line-height: 1.3;
            cursor: pointer;
        }
        .adm-grupo--travado .adm-grupo__topo,
        .adm-grupo--travado .adm-item > :not(.adm-item__ajuda) {
            opacity: 0.75;
        }
        .adm-grupo__topo {
            display: flex;
            align-items: center;
            gap: 0.625rem;
            min-height: 3.25rem;
            padding-bottom: 0.75rem;
            margin-bottom: 0.5rem;
            border-bottom: 1px solid var(--p-content-border-color);
        }
        .adm-grupo__itens {
            list-style: none;
            margin: 0;
            padding: 0;
        }
        .adm-item {
            display: flex;
            align-items: center;
            gap: 0.625rem;
            min-height: 2.25rem;
            padding: 0.25rem 0;
        }
        .adm-item__ajuda {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            width: 1.75rem;
            height: 1.75rem;
            border-radius: 50%;
            border: 0;
            background: transparent;
            color: var(--p-text-muted-color);
            flex: none;
            cursor: help;
        }
        .adm-item__ajuda:hover,
        .adm-item__ajuda:focus-visible {
            color: var(--p-primary-color);
            background: var(--p-content-hover-background);
        }
        .adm-item__ajuda:focus-visible {
            outline: 2px solid var(--p-primary-color);
            outline-offset: 1px;
        }
    `
})
export class AdministradorEdicaoPage implements OnInit {
    private admin = inject(AdminService);
    private auth = inject(AuthService);
    private router = inject(Router);
    private msg = inject(MessageService);
    private fb = inject(NonNullableFormBuilder);
    private brasilApi = inject(BrasilApiService);
    private meuId = this.auth.usuario()?.id;

    /** Parâmetro da rota (ausente em /novo). */
    id = input<string>();
    readonly lista = LISTA;
    readonly secoes = SECOES_PERMISSOES;
    readonly ufs = UFS;
    readonly recorteFoto = RECORTES.fotoPerfil;

    novo = computed(() => !this.id());
    aba = signal<'dados' | 'permissoes' | 'historico'>('dados');
    atual = signal<Usuario | null>(null);
    carregando = signal(false);
    salvando = signal(false);
    buscandoCep = signal(false);
    erroCarga = signal<string | null>(null);
    /** Muda depois de salvar, para o histórico recarregar. */
    versaoHistorico = signal(0);
    fotoUrl = signal<string | null>(null);
    souEu = computed(() => !!this.atual() && this.atual()!.id === this.meuId);
    private tentou = signal(false);

    /** Permissões marcadas na tela (gravadas = as do atual). */
    selecionadas = signal<Set<Permissao>>(new Set());
    /** Minhas permissões efetivas: só posso conceder ou retirar estas. */
    minhas = computed(() => this.auth.permissoes());

    /** O que eu posso fazer aqui (o backend confere de novo). */
    pode = computed(() => ({
        editar: this.auth.tem('ADMINS_UPDATE'),
        senha: this.auth.tem('ADMINS_PASS'),
        desativar: this.auth.tem('ADMINS_DISABLE'),
        permissoes: this.auth.tem('ADMINS_PERMISSIONS')
    }));

    form = this.fb.group({
        nome: ['', Validators.required],
        cargo: [''],
        email: ['', [Validators.required, Validators.email]],
        documento: ['', (c: AbstractControl) => this.validarDocumento(c)],
        telefone: [''],
        whatsapp: [''],
        emailContato: ['', Validators.email],
        cep: [''],
        logradouro: [''],
        numero: [''],
        complemento: [''],
        bairro: [''],
        cidade: [''],
        uf: this.fb.control<string | null>(null),
        sobre: [''],
        ativo: [true],
        senha: ['']
    });
    totalControle = this.fb.control(false);
    valores = toSignal(this.form.valueChanges);
    private total = toSignal(this.totalControle.valueChanges, { initialValue: false });

    acessoTotal = computed(() => this.total());
    iniciais = computed(() => iniciaisDe(this.valores()?.nome ?? this.atual()?.nome));
    /** Documento de anunciante (conta de admin que também é imobiliária): CNPJ. */
    ehImobiliaria = computed(() => !!this.atual()?.papeis.includes('CORRETOR') && this.atual()?.tipoAnunciante === 'IMOBILIARIA');

    subtitulo = computed(() => {
        if (this.novo()) return 'A conta criada aqui entra pela administração; o acesso de cada área depende das permissões.';
        const c = this.atual()?.cargo;

        return c ? `${c} · ${this.atual()!.email}` : (this.atual()?.email ?? null);
    });

    /** Por que as permissões estão só para leitura (nulo = editáveis). */
    motivoSomenteLeitura = computed(() => {
        if (this.souEu()) return 'Estas são as suas permissões. Ninguém pode alterar as próprias permissões: peça a outro administrador.';
        if (!this.pode().permissoes) return 'Você não tem permissão para alterar permissões de administradores (ADMINS_PERMISSIONS).';
        const a = this.atual();
        if (a && !this.minhas().has('ADMINISTRADOR') && (a.permissoes ?? []).some((p) => p === 'ADMINISTRADOR' || !this.minhas().has(p))) {
            return 'Este administrador tem permissões que você não tem, por isso você não pode alterá-lo.';
        }

        return null;
    });
    somenteLeitura = computed(() => !!this.motivoSomenteLeitura());

    resumoPermissoes = computed(() => (this.acessoTotal() ? 'Total' : String(this.selecionadas().size)));

    podeSalvar = computed(() => this.novo() || this.pode().editar || this.pode().senha || this.pode().desativar || !this.somenteLeitura());

    constructor() {
        inject(ConfigService).definirTitulo('Administrador');
    }

    ngOnInit() {
        if (!this.id()) {
            this.aplicarTravas();

            return;
        }
        const id = Number(this.id());
        if (!Number.isInteger(id)) {
            this.erroCarga.set('Administrador não encontrado.');

            return;
        }
        this.carregar(id);
    }

    /** @param silencioso recarga depois de salvar: sem o estado de carregamento, para a página não piscar */
    private carregar(id: number, silencioso = false) {
        if (!silencioso) this.carregando.set(true);
        this.admin.usuario(id).subscribe({
            next: (u) => {
                this.carregando.set(false);
                if (!u.papeis.includes('ADMIN')) {
                    // conta de outro tipo: é editada na tela dela
                    void this.router.navigateByUrl(u.papeis.includes('CORRETOR') ? '/admin/usuarios/anunciantes' : '/admin/usuarios/clientes');

                    return;
                }
                this.atual.set(u);
                this.fotoUrl.set(u.fotoUrl);
                this.form.reset({
                    nome: u.nome,
                    cargo: u.cargo ?? '',
                    email: u.email,
                    documento: u.documento ?? '',
                    telefone: u.telefone ?? '',
                    whatsapp: u.whatsapp ?? '',
                    emailContato: u.emailContato ?? '',
                    cep: u.cep ?? '',
                    logradouro: u.logradouro ?? '',
                    numero: u.numero ?? '',
                    complemento: u.complemento ?? '',
                    bairro: u.bairro ?? '',
                    cidade: u.cidade ?? '',
                    uf: u.uf ?? null,
                    sobre: u.sobre ?? '',
                    ativo: u.ativo,
                    senha: ''
                });
                const gravadas = u.permissoes ?? [];
                this.totalControle.setValue(gravadas.includes('ADMINISTRADOR'));
                this.selecionadas.set(new Set(gravadas.filter((p) => p !== 'ADMINISTRADOR')));
                this.aplicarTravas();
                this.versaoHistorico.update((v) => v + 1);
            },
            error: (e) => {
                this.carregando.set(false);
                this.erroCarga.set(mensagemErro(e, 'Administrador não encontrado.'));
            }
        });
    }

    /** Desliga o que a pessoa logada não pode mexer. */
    private aplicarTravas() {
        const p = this.pode();
        const novo = this.novo();
        const dados = Object.keys(this.form.controls).filter((k) => k !== 'ativo' && k !== 'senha') as (keyof typeof this.form.controls)[];
        for (const k of dados) {
            if (!novo && !p.editar) this.form.controls[k].disable({ emitEvent: false });
        }
        if (this.souEu() || (!novo && !p.desativar)) this.form.controls.ativo.disable({ emitEvent: false });
        // acesso total: só quem tem acesso total concede ou tira
        if (this.somenteLeitura() || !this.minhas().has('ADMINISTRADOR')) this.totalControle.disable({ emitEvent: false });
    }

    // ------------------------------------------------------------- permissões

    marcada(p: Permissao): boolean {
        return this.acessoTotal() || this.selecionadas().has(p);
    }

    alternar(p: Permissao, marcar: boolean) {
        const s = new Set(this.selecionadas());
        if (marcar) s.add(p);
        else s.delete(p);
        this.selecionadas.set(s);
    }

    estadoGrupo(g: GrupoPermissoes): 'todos' | 'alguns' | 'nenhum' {
        if (this.acessoTotal()) return 'todos';
        const n = g.itens.filter((i) => this.selecionadas().has(i.permissao)).length;

        return n === 0 ? 'nenhum' : n === g.itens.length ? 'todos' : 'alguns';
    }

    /** Marca ou desmarca o grupo inteiro (só o que eu também tenho). */
    alternarGrupo(g: GrupoPermissoes, marcar: boolean) {
        const s = new Set(this.selecionadas());
        for (const i of g.itens) {
            if (!this.minhas().has(i.permissao)) continue;
            if (marcar) s.add(i.permissao);
            else s.delete(i.permissao);
        }
        this.selecionadas.set(s);
    }

    podeGrupo(g: GrupoPermissoes): boolean {
        return g.itens.some((i) => this.minhas().has(i.permissao));
    }

    contagem(g: GrupoPermissoes): string {
        const n = this.acessoTotal() ? g.itens.length : g.itens.filter((i) => this.selecionadas().has(i.permissao)).length;

        return `${n} de ${g.itens.length}`;
    }

    dica(p: Permissao, descricao: string): string {
        return this.minhas().has(p) || this.somenteLeitura() ? descricao : `${descricao} (Você não tem esta permissão, então não pode concedê-la.)`;
    }

    rotulo(p: string): string {
        return rotuloPermissao(p);
    }

    /** O que vai para o backend: só a master, ou as marcadas. */
    private permissoesPedidas(): Permissao[] {
        return this.acessoTotal() ? ['ADMINISTRADOR'] : [...this.selecionadas()];
    }

    private permissoesMudaram(): boolean {
        const antes = new Set(this.atual()?.permissoes ?? []);
        const depois = new Set(this.permissoesPedidas());

        return antes.size !== depois.size || [...depois].some((p) => !antes.has(p));
    }

    // ------------------------------------------------------------- dados

    mudarFoto(url: string | null) {
        this.fotoUrl.set(url);
        this.form.markAsDirty();
    }

    async buscarCep() {
        const cep = digitos(this.form.controls.cep.value);
        if (cep.length !== 8) {
            this.msg.add({ severity: 'warn', summary: 'CEP', detail: 'Informe um CEP com 8 dígitos.' });

            return;
        }
        this.buscandoCep.set(true);
        try {
            const r = await firstValueFrom(this.brasilApi.cep(cep));
            const uf = r.state?.toUpperCase();
            this.form.patchValue({
                ...(r.street ? { logradouro: r.street } : {}),
                ...(r.neighborhood ? { bairro: r.neighborhood } : {}),
                ...(r.city ? { cidade: r.city } : {}),
                ...(uf && UFS.includes(uf) ? { uf } : {})
            });
            this.form.markAsDirty();
            document.getElementById('adm-num')?.focus();
        } catch (e) {
            const naoEncontrado = e instanceof HttpErrorResponse && e.status === 404;
            this.msg.add({ severity: naoEncontrado ? 'warn' : 'error', summary: 'CEP', detail: naoEncontrado ? 'CEP não encontrado.' : 'Não foi possível consultar o CEP agora.' });
        } finally {
            this.buscandoCep.set(false);
        }
    }

    /** CPF (ou CNPJ, se a conta também for imobiliária) opcional; o gravado sem mudança não é revalidado. */
    private validarDocumento(c: AbstractControl): ValidationErrors | null {
        const d = digitos(c.value);
        if (!d || d === this.atual()?.documento) return null;
        const cnpj = this.ehImobiliaria();
        if (d.length < (cnpj ? 14 : 11)) return { incompleto: true };

        return documentoValido(d, cnpj) ? null : { documento: true };
    }

    invalido(campo: 'nome' | 'email' | 'senha' | 'documento' | 'emailContato'): boolean {
        const c = this.form.controls[campo];
        if (campo === 'senha') {
            const s = c.value;
            const ruim = this.novo() ? s.length < 8 : !!s && s.length < 8;

            return ruim && (c.touched || this.tentou());
        }

        return c.invalid && (c.touched || this.tentou());
    }

    // ------------------------------------------------------------- salvar

    async salvar() {
        this.tentou.set(true);
        if (this.form.invalid || this.invalidoSenha()) {
            this.form.markAllAsTouched();
            this.aba.set('dados');
            setTimeout(() => document.querySelector<HTMLElement>('#form-administrador [aria-invalid="true"], #form-administrador .ng-invalid input')?.focus());
            this.msg.add({ severity: 'warn', summary: 'Confira os dados', detail: 'Há campos obrigatórios ou inválidos em Informações pessoais.' });

            return;
        }
        const u = this.atual();
        const salvarDados = !u || this.form.dirty;
        const salvarPermissoes = !this.somenteLeitura() && (u ? this.permissoesMudaram() : this.permissoesPedidas().length > 0);
        if (!salvarDados && !salvarPermissoes) {
            this.msg.add({ severity: 'info', summary: 'Nada para salvar', detail: 'Nenhuma alteração foi feita.' });

            return;
        }
        this.salvando.set(true);
        try {
            let salvo = u;
            if (salvarDados) {
                const dto = this.dto(u);
                salvo = await firstValueFrom(u ? this.admin.atualizarUsuario(u.id, dto) : this.admin.criarUsuario(dto));
            }
            if (salvarPermissoes && salvo) {
                try {
                    await firstValueFrom(this.admin.permissoesUsuario(salvo.id, this.permissoesPedidas()));
                } catch (e) {
                    // a conta já foi salva: fica na página dela para tentar as permissões de novo
                    this.msg.add({ severity: 'error', summary: 'Permissões não salvas', detail: mensagemErro(e) });
                    if (!u) void this.router.navigate([LISTA, salvo.id], { replaceUrl: true });
                    else this.carregar(salvo.id, true);

                    return;
                }
            }
            this.msg.add({ severity: 'success', summary: 'Administrador salvo', detail: salvo?.nome ?? '' });
            // continua na edição: conta nova passa para a URL dela; a existente recarrega (form limpo e histórico novo)
            this.tentou.set(false);
            if (!u && salvo) void this.router.navigate([LISTA, salvo.id], { replaceUrl: true });
            else if (salvo) this.carregar(salvo.id, true);
        } catch (e) {
            this.msg.add({ severity: 'error', summary: 'Não foi possível salvar', detail: mensagemErro(e) });
        } finally {
            this.salvando.set(false);
        }
    }

    private dto(u: Usuario | null): UsuarioAdminForm {
        const v = this.form.getRawValue();
        // mantém os papéis que a conta já tinha (ex.: também corretor) e o CRECI, que não aparecem aqui
        const papeis: Perfil[] = Array.from(new Set<Perfil>([...(u?.papeis ?? []), 'ADMIN']));
        const vazio = (s: string | null | undefined) => (s && s.trim() ? s.trim() : null);
        const adicionais: DadosAdicionaisUsuario = {
            fotoUrl: this.fotoUrl(),
            cargo: vazio(v.cargo),
            whatsapp: vazio(digitos(v.whatsapp)),
            emailContato: vazio(v.emailContato),
            sobre: vazio(v.sobre),
            cep: vazio(digitos(v.cep)),
            logradouro: vazio(v.logradouro),
            numero: vazio(v.numero),
            complemento: vazio(v.complemento),
            bairro: vazio(v.bairro),
            cidade: vazio(v.cidade),
            uf: v.uf || null
        };

        return {
            nome: v.nome.trim(),
            email: v.email.trim(),
            telefone: v.telefone || null,
            creci: u?.creci ?? null,
            papeis,
            ativo: u?.id === this.meuId ? true : v.ativo,
            senha: v.senha || null,
            tipoAnunciante: (u?.tipoAnunciante as TipoAnunciante | null) ?? null,
            documento: digitos(v.documento) || null,
            adicionais
        };
    }

    private invalidoSenha(): boolean {
        const s = this.form.controls.senha.value;

        return this.novo() ? s.length < 8 : !!s && s.length < 8;
    }
}
