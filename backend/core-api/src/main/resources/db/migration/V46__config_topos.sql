-- Aparência das faixas de topo (hero) da página inicial e de /anunciar, definida na aba "Topos das páginas"
-- de /admin/configuracoes: fundo (padrão, cor, degradê ou imagem), cor do texto, altura, textos e selos.
-- JSON no formato de ToposSite ({"home": {...}, "anunciar": {...}}); nulo = aparência padrão nas duas páginas.
alter table configuracoes add column topos text;
