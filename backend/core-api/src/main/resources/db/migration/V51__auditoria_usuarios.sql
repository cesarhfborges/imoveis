-- Auditoria das contas: tudo o que acontece com um usuário (cadastro, edição, senha, situação, permissões, tokens,
-- pedido de remoção…), quem fez, de onde e quando. Substitui o histórico só de permissões (permissao_historico).
create table usuario_auditoria (
    id            bigserial primary key,
    usuario_id    bigint                   not null references usuarios (id) on delete cascade,
    -- quem fez (nulo = sistema/moderação automática, ou conta apagada depois; o nome continua guardado)
    autor_id      bigint references usuarios (id) on delete set null,
    autor_nome    varchar(120),
    -- ADMIN (painel), PROPRIO (o próprio usuário), MODERACAO (julgamento de denúncias) ou SISTEMA
    origem        varchar(20)              not null,
    evento        varchar(40)              not null,
    resumo        varchar(300),
    -- JSON: { alteracoes: [{campo, antes, depois}], adicionadas: [], removidas: [], observacao }
    detalhes      text,
    ip            varchar(64),
    criado_em     timestamp with time zone not null default now(),
    atualizado_em timestamp with time zone not null default now()
);

create index ix_usuario_auditoria_usuario on usuario_auditoria (usuario_id, criado_em desc);

-- O histórico de permissões que já existia vira eventos PERMISSOES.
insert into usuario_auditoria (usuario_id, autor_id, autor_nome, origem, evento, resumo, detalhes, criado_em, atualizado_em)
select usuario_id,
       alterado_por_id,
       alterado_por_nome,
       'ADMIN',
       'PERMISSOES',
       'Permissões alteradas',
       json_build_object(
               'adicionadas', coalesce(to_json(string_to_array(adicionadas, ',')), '[]'::json),
               'removidas', coalesce(to_json(string_to_array(removidas, ',')), '[]'::json))::text,
       criado_em,
       atualizado_em
from permissao_historico;

drop table permissao_historico;
