import { Injectable, computed, inject, signal } from '@angular/core';
import { ConfigService } from './config.service';
import { Notificacao } from '@/app/core/models/models';

export type PermissaoNavegador = NotificationPermission | 'indisponivel';

/** Marca, neste navegador, que o pedido automático de permissão já foi feito (depois disso, só pelo botão do sino). */
const CHAVE_PEDIDO = 'imoveis.notificacoes-navegador.pedido';

/**
 * Avisos do navegador (Notification API) para as notificações em tempo real.
 *
 * - Só funciona em contexto seguro (https ou localhost) e com a regra "Avisos do navegador" ligada.
 * - A permissão é pedida a partir de um clique (Firefox e Safari recusam pedidos sem gesto do usuário): na primeira
 *   vez que a pessoa abre o sino e, depois, pelo botão "Ativar" do próprio sino.
 * - O aviso aparece só quando o site não está em foco; com a página à vista, o toast da própria página já avisa.
 *   A `tag` com o id evita avisos repetidos quando há várias abas abertas.
 */
@Injectable({ providedIn: 'root' })
export class NotificacaoNavegadorService {
    private config = inject(ConfigService);

    readonly suportado = typeof window !== 'undefined' && 'Notification' in window && window.isSecureContext;
    readonly permissao = signal<PermissaoNavegador>(this.suportado ? Notification.permission : 'indisponivel');

    /** Regra ligada e navegador compatível. */
    readonly ativo = computed(() => this.suportado && this.config.config().notificacoesNavegador !== false);
    /** Mostra no sino o convite para ativar (permissão ainda não decidida). */
    readonly podePedir = computed(() => this.ativo() && this.permissao() === 'default');
    /** A pessoa bloqueou: só dá para reverter pelas configurações do navegador. */
    readonly bloqueado = computed(() => this.ativo() && this.permissao() === 'denied');

    constructor() {
        // a permissão pode mudar pelas configurações do navegador (cadeado da barra de endereço) sem recarregar
        if (this.suportado && navigator.permissions?.query) {
            navigator.permissions
                .query({ name: 'notifications' as PermissionName })
                .then((status) => (status.onchange = () => this.permissao.set(Notification.permission)))
                .catch(() => undefined);
        }
    }

    /** Pede a permissão (chamar a partir de um clique). */
    async pedir(): Promise<PermissaoNavegador> {
        if (!this.ativo()) return this.permissao();
        this.marcarPedido();
        try {
            this.permissao.set(await Notification.requestPermission());
        } catch {
            this.permissao.set(Notification.permission);
        }
        return this.permissao();
    }

    /** Primeiro clique no sino: pede uma vez só, para não insistir a cada abertura. */
    pedirNaPrimeiraVez() {
        if (this.podePedir() && !this.jaPediu()) void this.pedir();
    }

    /** Mostra o aviso do sistema para uma notificação que acabou de chegar (se permitido e o site estiver sem foco). */
    mostrar(n: Notificacao, aoClicar: () => void) {
        if (!this.ativo() || this.permissao() !== 'granted' || document.hasFocus()) return;
        try {
            const aviso = new Notification(n.titulo, {
                body: n.mensagem ?? undefined,
                tag: 'notificacao-' + n.id,
                icon: this.config.config().faviconUrl || '/favicon.ico'
            });
            aviso.onclick = () => {
                window.focus();
                aviso.close();
                aoClicar();
            };
        } catch {
            // Chrome no Android só aceita avisos via service worker: ali fica só o sino e o toast
        }
    }

    private jaPediu(): boolean {
        try {
            return localStorage.getItem(CHAVE_PEDIDO) === '1';
        } catch {
            return false;
        }
    }

    private marcarPedido() {
        try {
            localStorage.setItem(CHAVE_PEDIDO, '1');
        } catch {
            // navegação privada sem armazenamento: o convite continua no sino
        }
    }
}
