import { Directive, ElementRef, afterNextRender, effect, inject, input, signal } from '@angular/core';

/**
 * Tipos de campo e o teclado virtual que cada um pede no celular.
 *  - numerico: CPF, CNPJ, CEP, horário (teclado só de números; máscaras não combinam com type="number")
 *  - telefone: teclado de telefone (o app-telefone-input já usa)
 *  - email:    teclado com @ e ponto, sem maiúscula automática nem corretor
 *  - url:      teclado com / e .com, sem maiúscula automática nem corretor
 *  - busca:    tecla Enter vira "Buscar"
 *  - nome:     nomes próprios (pessoa, empresa, rua, bairro, cidade): maiúscula em cada palavra
 *  - codigo:   CRECI, slug, @usuário, cor hexadecimal: sem maiúscula automática nem corretor
 *  - senha:    sem maiúscula automática nem corretor
 */
export type TipoTeclado = 'numerico' | 'telefone' | 'email' | 'url' | 'busca' | 'nome' | 'codigo' | 'senha';

const SEM_CORRECAO = { autocapitalize: 'none', autocorrect: 'off', spellcheck: 'false' };

const ATRIBUTOS: Record<TipoTeclado, Record<string, string>> = {
    numerico: { inputmode: 'numeric', ...SEM_CORRECAO },
    telefone: { inputmode: 'tel', ...SEM_CORRECAO },
    email: { inputmode: 'email', ...SEM_CORRECAO },
    url: { inputmode: 'url', ...SEM_CORRECAO },
    busca: { inputmode: 'search', enterkeyhint: 'search' },
    nome: { autocapitalize: 'words' },
    codigo: { ...SEM_CORRECAO },
    senha: { ...SEM_CORRECAO }
};

/**
 * Ajusta o teclado virtual do celular conforme o tipo do campo: `<input appTeclado="email">`.
 * Funciona no próprio <input>/<textarea> e nos componentes do PrimeNG que têm o input dentro (p-inputmask,
 * p-password, p-autocomplete, p-inputnumber), onde atributos como inputmode, colocados no componente, não chegam
 * ao campo de verdade.
 *
 * A tecla Enter ("Próximo"/"Ir") é ajustada para todos os campos pelo TecladoMobileService.
 */
@Directive({ selector: '[appTeclado]' })
export class Teclado {
    private el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    tipo = input.required<TipoTeclado>({ alias: 'appTeclado' });

    /** O campo que recebe os atributos (nos componentes, só existe depois do primeiro render). */
    private campo = signal<HTMLElement | null>(null);

    constructor() {
        if (this.el instanceof HTMLInputElement || this.el instanceof HTMLTextAreaElement) {
            this.campo.set(this.el);
        } else {
            afterNextRender(() => this.campo.set(this.el.querySelector<HTMLElement>('input:not([type="hidden"]), textarea')));
        }
        effect(() => {
            const campo = this.campo();
            if (campo) this.aplicar(campo, this.tipo());
        });
    }

    private aplicar(campo: HTMLElement, tipo: TipoTeclado) {
        for (const [nome, valor] of Object.entries(ATRIBUTOS[tipo])) campo.setAttribute(nome, valor);
    }
}
