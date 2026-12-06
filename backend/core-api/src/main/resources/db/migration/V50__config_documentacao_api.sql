-- Regra do site (aba Regras em /admin/configuracoes):
--  documentacao_api: a documentação da API aberta (Swagger UI em /api/docs e o OpenAPI em /api/docs/openapi.json)
--  fica disponível. Desligada, essas rotas respondem 404; a API em si (/api/v1) continua funcionando.
alter table configuracoes add column documentacao_api boolean not null default true;
