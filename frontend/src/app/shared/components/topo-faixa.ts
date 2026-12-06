import { Component, computed, input } from '@angular/core';
import { TopoPagina } from '@/app/core/models/models';
import { HeroDecor } from './hero-decor';

/**
 * Faixa de topo (hero) das páginas públicas, com a aparência e os textos definidos em
 * /admin/configuracoes > Páginas: fundo (padrão, cor, degradê ou imagem), decoração, cor do texto,
 * altura, chapéu, título com destaque, subtítulo e selos.
 *
 * Uso: `<section appTopoFaixa [topo]="..." grade="hero__conteudo" tituloId="hero-titulo" aria-labelledby="hero-titulo">`.
 * O conteúdo projetado (ex.: o cartão de busca da home) entra na grade, ao lado dos textos.
 */
@Component({
    // componente aplicado como atributo em <section>/<div> (por isso o seletor não é app-*)
    // eslint-disable-next-line @angular-eslint/component-selector
    selector: 'section[appTopoFaixa], div[appTopoFaixa]',
    imports: [HeroDecor],
    host: {
        class: 'hero',
        '[class.hero--texto-escuro]': 'topo().textoEscuro',
        '[class.hero--compacta]': "topo().altura === 'COMPACTA'",
        '[class.hero--ampla]': "topo().altura === 'AMPLA'",
        '[style]': 'estilo()'
    },
    template: `
        @if (topo().decoracao) {
            <app-hero-decor />
        }
        <div class="site-container" [class]="grade()">
            <div class="hero__texto">
                @if (topo().chapeu) {
                    <span class="hero__chapeu"><i class="pi {{ iconeChapeu() }}" aria-hidden="true"></i> {{ topo().chapeu }}</span>
                }
                <h1 [id]="tituloId()">
                    {{ titulo().inicio }}
                    @if (titulo().destaque) {
                        <span class="hero__destaque">{{ titulo().destaque }}</span>
                    }
                </h1>
                @if (topo().subtitulo) {
                    <p class="hero__sub">{{ topo().subtitulo }}</p>
                }
                @if (topo().mostrarSelos && topo().selos.length) {
                    <ul class="hero__selos">
                        @for (s of topo().selos; track $index) {
                            <li><i class="pi {{ s.icone }}" aria-hidden="true"></i> {{ s.texto }}</li>
                        }
                    </ul>
                }
            </div>
            <ng-content />
        </div>
    `
})
export class TopoFaixa {
    topo = input.required<TopoPagina>();
    /** Classe da grade interna (layout de cada página). */
    grade = input('');
    tituloId = input.required<string>();
    iconeChapeu = input('pi-sparkles');
    /** Título usado quando o administrador deixa o título vazio (na home, vem do slogan). */
    tituloPadrao = input<{ inicio: string; destaque: string } | null>(null);

    titulo = computed(() => {
        const t = this.topo();
        const titulo = t.titulo?.trim();
        if (!titulo && this.tituloPadrao()) return this.tituloPadrao()!;
        return { inicio: titulo ?? '', destaque: t.destaque?.trim() ?? '' };
    });

    /** Fundo e cor do destaque como variáveis CSS (lidas por .hero e .hero__destaque em _site.scss). */
    estilo = computed(() => {
        const t = this.topo();
        const estilo: Record<string, string> = {};
        const fundo = fundoTopo(t);
        if (fundo) estilo['--hero-fundo'] = fundo;
        if (t.corDestaque) estilo['--hero-destaque'] = `linear-gradient(90deg, ${t.corDestaque}, ${t.corDestaque})`;
        return estilo;
    });
}

/** Valor de `background` da faixa; nulo = degradê padrão do tema (definido no CSS). */
export function fundoTopo(t: TopoPagina): string | null {
    switch (t.fundo) {
        case 'COR':
            return t.cor1;
        case 'GRADIENTE':
            return t.cor1 && t.cor2 ? `linear-gradient(${t.angulo ?? 135}deg, ${t.cor1}, ${t.cor2})` : null;
        case 'IMAGEM': {
            if (!t.imagemUrl) return null;
            // o backend só aceita URLs sem aspas, parênteses e espaços; o escape é uma garantia a mais
            const url = t.imagemUrl.replace(/["\\\s()]/g, (c) => encodeURIComponent(c));
            const camada = `color-mix(in srgb, ${t.corSobreposicao ?? '#000000'} ${t.sobreposicao ?? 0}%, transparent)`;
            return `linear-gradient(${camada}, ${camada}), url("${url}") center ${t.imagemPosicao ?? 'center'} / cover no-repeat`;
        }
        default:
            return null;
    }
}
