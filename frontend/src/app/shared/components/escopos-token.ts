import { Component, computed, input, model } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CheckboxModule } from 'primeng/checkbox';
import { ButtonModule } from 'primeng/button';
import { Permissao } from '@/app/core/models/models';
import { GRUPOS_ESCOPOS } from '@/app/core/models/escopos-token';

/**
 * Escolha das permissões (escopos) de um token da API. Mostra o catálogo inteiro; o que o dono não pode dar fica
 * desabilitado com o motivo, para a pessoa entender por que não aparece.
 */
@Component({
    selector: 'app-escopos-token',
    imports: [FormsModule, CheckboxModule, ButtonModule],
    template: `
        <div class="flex flex-wrap items-center justify-between gap-2">
            <span class="text-sm text-muted-color" aria-live="polite">{{ selecionados().length }} de {{ disponiveis().length }} permissões</span>
            <div class="flex gap-1">
                <p-button type="button" label="Só leitura" size="small" [text]="true" (onClick)="soLeitura()" />
                <p-button type="button" label="Todas" size="small" [text]="true" (onClick)="todas()" />
                <p-button type="button" label="Nenhuma" size="small" [text]="true" severity="secondary" (onClick)="selecionados.set([])" />
            </div>
        </div>
        <div class="flex flex-col gap-3 mt-2">
            @for (g of gruposVisiveis(); track g.id) {
                <div role="group" class="esc-grupo" [attr.aria-labelledby]="prefixo() + '-g-' + g.id">
                    <div class="flex items-center gap-2 font-semibold mb-2" [id]="prefixo() + '-g-' + g.id">
                        <i [class]="g.icone + ' text-primary'" aria-hidden="true"></i>{{ g.titulo }}
                    </div>
                    <ul class="list-none m-0 p-0 flex flex-col gap-2">
                        @for (i of g.itens; track i.permissao) {
                            @let pode = podeDar().has(i.permissao);
                            <li class="flex items-start gap-2">
                                <p-checkbox
                                    [inputId]="prefixo() + '-' + i.permissao"
                                    [binary]="true"
                                    [ngModel]="marcados().has(i.permissao)"
                                    (ngModelChange)="alternar(i.permissao, $event)"
                                    [ngModelOptions]="{ standalone: true }"
                                    [ariaLabelledBy]="prefixo() + '-r-' + i.permissao"
                                    class="mt-0.5"
                                />
                                <label [for]="prefixo() + '-' + i.permissao" class="flex flex-col leading-snug" [id]="prefixo() + '-r-' + i.permissao">
                                    <span>{{ i.rotulo }}</span>
                                    <small class="text-muted-color">{{ i.descricao }}</small>
                                    @if (!pode) {
                                        <small class="text-red-600 dark:text-red-400">Sem efeito: você não tem mais esta permissão no painel. Desmarque para salvar.</small>
                                    }
                                </label>
                            </li>
                        }
                    </ul>
                </div>
            }
        </div>
        @if (ocultas() > 0) {
            <p class="text-sm text-muted-color mt-2 mb-0">
                <i class="pi pi-info-circle mr-1" aria-hidden="true"></i>
                {{ ocultas() === 1 ? 'Outra permissão não aparece' : 'Outras ' + ocultas() + ' permissões não aparecem' }} porque você não {{ ocultas() === 1 ? 'a' : 'as' }} tem no painel. Um token nunca recebe mais do que o dono pode.
            </p>
        }
    `,
    styles: `
        .esc-grupo {
            border: 1px solid var(--p-content-border-color);
            border-radius: var(--p-content-border-radius);
            padding: 0.75rem 1rem;
        }
    `
})
export class EscoposToken {
    /** Permissões que o dono pode dar a um token deste perfil. */
    disponiveis = input.required<Permissao[]>();
    /** Prefixo dos ids (a página tem a lista da criação e a do diálogo de edição). */
    prefixo = input('esc');
    selecionados = model<Permissao[]>([]);

    /** Só o que posso dar, mais o que o token já tem (para poder tirar o que perdi no painel). */
    readonly visiveis = computed(() => new Set([...this.disponiveis(), ...this.selecionados()]));
    readonly gruposVisiveis = computed(() =>
        GRUPOS_ESCOPOS.map((g) => ({ ...g, itens: g.itens.filter((i) => this.visiveis().has(i.permissao)) })).filter((g) => g.itens.length > 0)
    );

    readonly ocultas = computed(() => GRUPOS_ESCOPOS.reduce((n, g) => n + g.itens.filter((i) => !this.visiveis().has(i.permissao)).length, 0));
    readonly podeDar = computed(() => new Set(this.disponiveis()));
    readonly marcados = computed(() => new Set(this.selecionados()));

    alternar(p: Permissao, ligado: boolean) {
        const s = new Set(this.selecionados());

        if (ligado) s.add(p);
        else s.delete(p);
        this.selecionados.set(this.ordenar(s));
    }

    todas() {
        this.selecionados.set([...this.disponiveis()]);
    }

    /** Consultas e visualizações, sem nada que altere dados. */
    soLeitura() {
        const leitura = new Set<Permissao>(['IMOVEIS_CONSULTA', 'ANUNCIOS_LIST', 'ANUNCIOS_REPORT', 'CONTATOS_LIST']);

        this.selecionados.set(this.disponiveis().filter((p) => leitura.has(p)));
    }

    private ordenar(s: Set<Permissao>): Permissao[] {
        return GRUPOS_ESCOPOS.flatMap((g) => g.itens.map((i) => i.permissao)).filter((p) => s.has(p));
    }
}
