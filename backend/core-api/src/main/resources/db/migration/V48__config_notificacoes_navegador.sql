-- Regra do site (aba Regras em /admin/configuracoes):
--  notificacoes_navegador: o site pede permissão ao navegador e mostra as notificações em tempo real como aviso do
--  sistema quando a aba não está em foco.
alter table configuracoes add column notificacoes_navegador boolean not null default true;
