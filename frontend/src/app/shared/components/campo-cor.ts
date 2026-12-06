import { Component, forwardRef, input, signal } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { Teclado } from '@/app/shared/directives/teclado';

const HEX = /^#[0-9a-fA-F]{6}$/;

/**
 * Campo de cor (#rrggbb) para Reactive Forms: seletor nativo do navegador + código hex digitável.
 * Usa o seletor nativo em vez do p-colorpicker porque este não é acessível a leitores de tela (WCAG AA).
 * O código digitado só vai para o formulário quando é um hex completo.
 */
@Component({
    selector: 'app-campo-cor',
    imports: [Teclado, InputTextModule],
    providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => CampoCor), multi: true }],
    template: `
        <div class="flex items-center gap-2">
            <input
                type="color"
                class="w-10 h-10 p-0.5 rounded-border border border-surface bg-transparent cursor-pointer shrink-0"
                [value]="valor()"
                [disabled]="desabilitado()"
                [attr.aria-label]="rotulo() + ' (seletor de cor)'"
                (input)="escolher($any($event.target).value)"
                (blur)="tocado()"
            />
            <input
                pInputText
                [id]="inputId()"
                class="w-28 font-mono uppercase" appTeclado="codigo"
                maxlength="7"
                spellcheck="false"
                autocomplete="off"
                [value]="texto()"
                [disabled]="desabilitado()"
                [attr.aria-invalid]="!valido()"
                [attr.aria-describedby]="valido() ? null : inputId() + '-erro'"
                (input)="digitar($any($event.target).value)"
                (blur)="tocado(); texto.set(valor())"
            />
        </div>
        @if (!valido()) {
            <small [id]="inputId() + '-erro'" class="text-red-600 dark:text-red-400">Use o formato #RRGGBB.</small>
        }
    `
})
export class CampoCor implements ControlValueAccessor {
    /** Id do campo de texto (para o <label for>). */
    inputId = input.required<string>();
    /** Nome do campo, para o rótulo acessível do seletor nativo. */
    rotulo = input('Cor');

    valor = signal('#000000');
    texto = signal('#000000');
    valido = signal(true);
    desabilitado = signal(false);

    private mudou: (v: string) => void = () => {};
    tocado: () => void = () => {};

    escolher(v: string) {
        this.valor.set(v);
        this.texto.set(v);
        this.valido.set(true);
        this.mudou(v);
    }

    digitar(v: string) {
        const cor = v.startsWith('#') ? v : '#' + v;
        this.texto.set(v);
        this.valido.set(HEX.test(cor));
        if (HEX.test(cor)) {
            this.valor.set(cor.toLowerCase());
            this.mudou(cor.toLowerCase());
        }
    }

    writeValue(v: string | null): void {
        const cor = v && HEX.test(v) ? v.toLowerCase() : '#000000';
        this.valor.set(cor);
        this.texto.set(cor);
        this.valido.set(true);
    }

    registerOnChange(fn: (v: string) => void): void {
        this.mudou = fn;
    }

    registerOnTouched(fn: () => void): void {
        this.tocado = fn;
    }

    setDisabledState(d: boolean): void {
        this.desabilitado.set(d);
    }
}
