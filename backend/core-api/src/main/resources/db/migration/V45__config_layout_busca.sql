-- Layout padrão da lista de resultados da busca (/venda, /aluguel, /imovel-novo, /temporada),
-- definido na aba Regras de /admin/configuracoes. O visitante pode trocar pelo seletor da própria busca.
--  LISTA: um cartão horizontal por linha (como sempre foi)
--  GRADE: cartões verticais lado a lado
alter table configuracoes add column layout_busca varchar(10) not null default 'LISTA';
