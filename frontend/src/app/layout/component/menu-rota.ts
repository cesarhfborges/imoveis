/** Normaliza o `routerLink` de um item do menu para o caminho absoluto usado na comparação com a URL. */
export function caminhoDoLink(routerLink: unknown): string | null {
    if (routerLink == null) return null;
    const partes = Array.isArray(routerLink) ? routerLink : [routerLink];
    const caminho = ('/' + partes.map(String).join('/')).replace(/\/{2,}/g, '/');
    return caminho.length > 1 ? caminho.replace(/\/$/, '') : caminho;
}
