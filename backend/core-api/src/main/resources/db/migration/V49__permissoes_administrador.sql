-- Permissões dos administradores (ver Permissao.java). ADMINISTRADOR é a permissão master (acesso a tudo).
create table usuario_permissoes (
    usuario_id bigint      not null references usuarios (id) on delete cascade,
    permissao  varchar(40) not null,
    primary key (usuario_id, permissao)
);

-- Ninguém perde acesso com a mudança: todo administrador que já existe recebe a permissão master.
insert into usuario_permissoes (usuario_id, permissao)
select distinct usuario_id, 'ADMINISTRADOR'
from usuario_papeis
where papel = 'ADMIN';

-- Histórico de alterações de permissões (quem alterou, em quem, o que mudou e quando).
create table permissao_historico (
    id                bigserial primary key,
    usuario_id        bigint                   not null references usuarios (id) on delete cascade,
    alterado_por_id   bigint references usuarios (id) on delete set null,
    alterado_por_nome varchar(120),
    adicionadas       varchar(2000),
    removidas         varchar(2000),
    criado_em         timestamp with time zone not null default now(),
    atualizado_em     timestamp with time zone not null default now()
);

create index ix_permissao_historico_usuario on permissao_historico (usuario_id, criado_em desc);

-- Cadastro do administrador: cargo/função na equipe.
alter table usuarios
    add column cargo varchar(80);
