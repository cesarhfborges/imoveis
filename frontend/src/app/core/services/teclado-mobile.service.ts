import { DOCUMENT } from '@angular/common';
import { Injectable, inject } from '@angular/core';

/** Marca o enterkeyhint posto por este serviço (o que foi escrito no template, ex.: "search", é respeitado). */
const AUTO = 'data-enterkeyhint-auto';

/** Inputs em que não se digita texto: não recebem "Próximo" nem entram na sequência. */
const SEM_TEXTO = new Set(['hidden', 'checkbox', 'radio', 'file', 'button', 'submit', 'reset', 'image', 'range', 'color']);

/**
 * Tecla Enter do teclado virtual em todos os formulários do site, sem configurar campo a campo:
 *  - cada campo de texto ganha `enterkeyhint="next"` ("Próximo") se houver outro campo depois dele no mesmo
 *    formulário (ou diálogo), e o último ganha "go" ("Ir", que envia o formulário) ou "done" ("Concluído", fora de form);
 *  - em tela de toque, Enter num campo "Próximo" leva ao campo seguinte em vez de enviar o formulário pela metade.
 *    No computador o Enter continua como sempre.
 *
 * O enterkeyhint é calculado no toque e no foco (antes de o teclado abrir), então vale também para campos que
 * aparecem e somem com @if. Iniciado uma vez em app.config.ts.
 */
@Injectable({ providedIn: 'root' })
export class TecladoMobileService {
    private document = inject(DOCUMENT);
    private iniciado = false;

    iniciar() {
        if (this.iniciado || typeof window === 'undefined') return;
        this.iniciado = true;
        const preparar = (e: Event) => {
            if (e.target instanceof HTMLElement) this.prepararCampo(e.target);
        };
        // touchstart vem antes do foco: o teclado já abre com a tecla certa
        this.document.addEventListener('touchstart', preparar, { capture: true, passive: true });
        this.document.addEventListener('focusin', preparar, true);
        this.document.addEventListener('keydown', (e) => this.aoTeclar(e));
    }

    private prepararCampo(el: HTMLElement) {
        if (!this.ehCampoDeTexto(el) || el instanceof HTMLTextAreaElement) return;
        if (el.hasAttribute('enterkeyhint') && !el.hasAttribute(AUTO)) return;
        if (el.getAttribute('role') === 'combobox') return; // autocomplete: o Enter escolhe a sugestão
        const grupo = this.grupo(el);
        if (!grupo) return;
        const valor = this.proximo(el, grupo) ? 'next' : grupo instanceof HTMLFormElement ? 'go' : 'done';
        el.setAttribute('enterkeyhint', valor);
        el.setAttribute(AUTO, '');
    }

    private aoTeclar(e: KeyboardEvent) {
        if (e.key !== 'Enter' || e.defaultPrevented || e.isComposing || e.shiftKey || e.ctrlKey || e.altKey || e.metaKey) return;
        const el = e.target;
        if (!(el instanceof HTMLInputElement) || el.getAttribute('enterkeyhint') !== 'next' || !el.hasAttribute(AUTO)) return;
        if (!window.matchMedia('(pointer: coarse)').matches) return;
        const grupo = this.grupo(el);
        const proximo = grupo && this.proximo(el, grupo);
        if (!proximo) return;
        e.preventDefault();
        this.prepararCampo(proximo);
        proximo.focus();
    }

    /** O formulário do campo; fora de <form>, o diálogo em que ele está. */
    private grupo(el: HTMLElement): HTMLElement | null {
        return el.closest('form') ?? el.closest<HTMLElement>('[role="dialog"], .p-dialog');
    }

    /** Próximo campo preenchível (texto ou lista de seleção) depois de `el` no grupo. */
    private proximo(el: HTMLElement, grupo: HTMLElement): HTMLElement | null {
        const campos = Array.from(grupo.querySelectorAll<HTMLElement>('input, textarea, select, [role="combobox"][tabindex]')).filter((c) => this.ehDestino(c));
        const i = campos.indexOf(el);
        return i >= 0 ? (campos[i + 1] ?? null) : null;
    }

    private ehDestino(el: HTMLElement): boolean {
        if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
            if (!this.ehCampoDeTexto(el)) return false;
        } else if (el instanceof HTMLSelectElement) {
            if (el.disabled) return false;
        } else if (el.getAttribute('tabindex') === '-1' || el.getAttribute('aria-disabled') === 'true') {
            return false;
        }
        // visível e fora dos inputs escondidos de acessibilidade do PrimeNG
        return el.getClientRects().length > 0 && !el.closest('.p-hidden-accessible');
    }

    private ehCampoDeTexto(el: HTMLElement): el is HTMLInputElement | HTMLTextAreaElement {
        if (el instanceof HTMLTextAreaElement) return !el.disabled && !el.readOnly;
        return el instanceof HTMLInputElement && !SEM_TEXTO.has(el.type) && !el.disabled && !el.readOnly;
    }
}
