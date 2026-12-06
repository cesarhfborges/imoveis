-- Escopos dos tokens da API aberta: o que cada token pode fazer (mesmos nomes de Permissao; ver EscoposToken).
-- O token vale pela interseção dos escopos com o que o dono pode no momento da chamada.
create table api_token_escopos (
    token_id  bigint      not null references api_tokens (id) on delete cascade,
    permissao varchar(40) not null,
    primary key (token_id, permissao)
);

-- Tokens que já existem continuam fazendo o mesmo que antes: recebem todos os escopos.
insert into api_token_escopos (token_id, permissao)
select t.id, e.permissao
from api_tokens t
         cross join (values ('IMOVEIS_CONSULTA'), ('IMOVEIS_CONTATO'),
                            ('ANUNCIOS_LIST'), ('ANUNCIOS_CREATE'), ('ANUNCIOS_UPDATE'), ('ANUNCIOS_STATUS'),
                            ('ANUNCIOS_DELETE'), ('ANUNCIOS_REPORT'),
                            ('CONTATOS_LIST'), ('CONTATOS_UPDATE')) as e(permissao);
