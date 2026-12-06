# Backend — imoveis

Spring Boot 4.1.2 · Java 17 · Maven multi-módulo · empacotado como **WAR** · PostgreSQL · Flyway.

- **groupId** `br.com.chfb` · **artifactId** `imoveis` · **pacote base** `br.com.chfb.imoveis`

## Módulos

| Módulo | Pacote | O que tem |
|---|---|---|
| `shared-kernel` | `br.com.chfb.imoveis.sharedkernel` | Perfis (`Perfil`, hierarquia de login), `AuthUser`, exceções, `PageResponse`, `ApiError`, `BaseEntity` e portas (`AnuncianteProvider`, `ModeracaoPolicy`) |
| `listing` | `br.com.chfb.imoveis.listing` | Anúncios: entidades `Imovel`, `Contato`, `Favorito`; busca com filtros; controllers públicos, de gestão (corretor/admin) e de favoritos; migração `V2__anuncios.sql` |
| `core-api` (WAR) | `br.com.chfb.imoveis.coreapi` | `ImoveisApplication`, segurança, usuários, login, tokens de API, configuração do site, uploads, seed de dados; migração `V1__identidade.sql` |

Cada módulo segue a mesma organização: `config`, `controller`, `dto`, `entity`, `exception`, `repository`, `security`, `service`.

## Perfis de configuração (YAML)

- `application.yml` — configuração completa (é a de produção; valores sensíveis por variáveis de ambiente). Sempre carregado.
- `application-dev.yml` — **estende a base**: com o perfil `dev` ativo, o Spring carrega `application.yml` e depois este arquivo, que só sobrescreve o necessário (banco local, cookie sem `secure`, hot reload, dados de exemplo).

| Comando | Perfis Spring |
|---|---|
| `mvn -pl core-api -am spring-boot:run` (padrão, perfil Maven `dev`) | `dev` |
| `mvn -Pprod ... spring-boot:run` | nenhum (só `application.yml`) |
| `java -jar imoveis.war` | nenhum (só `application.yml`) |
| `--spring.profiles.active=dev` ou `SPRING_PROFILES_ACTIVE=dev` | `dev` em tempo de execução |

## Rodar em desenvolvimento (hot reload)

```bash
# banco: crie um database "imoveis" no seu Postgres (dev usa admin/secretpassword em localhost:5432)
cd backend
mvn -pl core-api -am spring-boot:run
```

O `spring-boot-devtools` reinicia a aplicação quando as classes são recompiladas (na IDE: "Build Project"/salvar com compilação automática) e avisa o navegador via LiveReload. As pastas `target/classes` de `listing` e `shared-kernel` também são observadas.

Usuários criados automaticamente em dev: `admin@imoveis.local / admin12345`, `corretor@imoveis.local / corretor123`, `imobiliaria@imoveis.local / corretor123`, `cliente@imoveis.local / cliente123`.

## Gerar o WAR

```bash
mvn -Pprod package        # core-api/target/imoveis.war
java -jar core-api/target/imoveis.war   # também roda sozinho (Tomcat embutido)
```

Para Tomcat externo: copie `imoveis.war` para `webapps/`. O `META-INF/context.xml` define o cookie de sessão como `SameSite=Strict`.

Variáveis de produção: `DB_URL`, `DB_USER`, `DB_PASSWORD`, `APP_FRONTEND_ORIGINS` (origens do front, separadas por vírgula), `APP_API_CORS_ORIGINS`, `APP_UPLOADS_DIR`, `APP_ADMIN_EMAIL` + `APP_ADMIN_SENHA` (cria o primeiro administrador), `APP_API_DOCS_ADMIN` (mostra as rotas de
administração no Swagger; padrão `false`).

## Segurança

### API do site — `/app/**` (cookie de sessão, só para o front)
- Login: `POST /app/auth/login` `{email, senha, perfil, area}` → cookie `IMOVEIS_SESSION` (`HttpOnly`, `SameSite=Strict`, `Secure` em prod).
- CSRF obrigatório (cookie `XSRF-TOKEN` → cabeçalho `X-XSRF-TOKEN`; o Angular envia sozinho). `GET /app/auth/csrf` garante o cookie.
- Trava de origem (`FrontendOnlyFilter`): recusa chamadas de outros sites (`Sec-Fetch-Site: cross-site`), `Origin` desconhecida, e métodos de escrita sem `Origin`/`Referer` permitidos.
- CORS liberado só para `app.security.frontend-origins`.

### API aberta — `/api/v1/**` (token Bearer, sem sessão)
- **Só corretores e administradores** têm tokens (clientes não). Gerados em *Tokens da API* (front) ou `POST /app/conta/tokens`, com perfil CORRETOR ou ADMIN. Formato `imv_…`; só o hash SHA-256 fica no banco.
- `Authorization: Bearer imv_...`
- **Permissões do token (escopos):** cada token recebe, na criação, as permissões que pode usar (as mesmas de
  `Permissao`, limitadas ao que a API expõe: `EscoposToken`). Tabela `api_token_escopos` (V52; os tokens que já
  existiam receberam todos). Escopos possíveis:
  - qualquer dono: `IMOVEIS_CONSULTA` (busca e detalhe) e `IMOVEIS_CONTATO` (telefone e mensagem ao anunciante);
  - token de **corretor**: todos os de `ANUNCIOS_*` e `CONTATOS_*` (sempre sobre os próprios anúncios);
  - token de **administrador**: só os `ANUNCIOS_*`/`CONTATOS_*` que o dono tem no painel.
- O token vale, **a cada chamada**, pela interseção `escopos ∩ o que o dono pode agora`: tirar a permissão do dono
  no painel tira do token na hora. Não existe atalho: um token nunca tem `ADMINISTRADOR`, só os escopos listados.
- Toda rota `/api/v1/**` precisa de `@HasPermission` (conferida pelo `PermissaoInterceptor` contra os escopos); rota
  sem a anotação responde 403 para qualquer token. Sem o escopo: 403 "Este token não tem a permissão necessária (X)".
- Rotas: `GET /app/conta/tokens/escopos` (o que posso dar, por perfil), `POST /app/conta/tokens` (`escopos`
  obrigatório, só entre os disponíveis, senão 403), `PUT /app/conta/tokens/{id}/escopos` (troca; auditado como
  `TOKEN_ALTERADO`). O DTO traz `escopos` (concedidos) e `efetivos` (o que vale hoje).

### Perfis e hierarquia
| Papel do usuário | Pode entrar como |
|---|---|
| Cliente | Cliente |
| Corretor (corretor ou imobiliária) | Corretor — conta de anunciante não entra como cliente |
| Administrador | Administrador, Corretor, Cliente |

- `/conta/login` (front) aceita **Cliente** ou **Corretor**; o perfil **Administrador** só entra por `/admin/login` (`area: "admin"`).
- A sessão/token carrega **apenas o perfil escolhido** (`ROLE_CLIENTE`, `ROLE_CORRETOR` ou `ROLE_ADMIN`).
- `/app/corretor/**` e `/api/v1/corretor/**` → CORRETOR (somente os próprios anúncios).
- `/app/admin/**` e `/api/v1/admin/**` → ADMIN (anúncios de todos, usuários, configurações) **e a permissão do endpoint**.

### Permissões dos administradores
- Cada administrador tem permissões (`Permissao` no shared-kernel, tabela `usuario_permissoes`): uma por ação de
  cada área (`CLIENTES_LIST`, `CLIENTES_UPDATE`, `CONFIG_UPDATE`…). **`ADMINISTRADOR`** é a master e vale por todas.
  Os administradores que já existiam na V49 receberam `ADMINISTRADOR`; o administrador criado no painel nasce sem
  nenhuma.
- Endpoint de admin declara a permissão com **`@HasPermission({Permissao.X, Permissao.Y})`** (basta uma da lista;
  `ADMINISTRADOR` sempre vale). Na classe e no método, as duas se somam (classe `CLIENTES_LIST` + método
  `CLIENTES_DELETE` = precisa das duas). `@HasPermission({})` = qualquer administrador. Endpoint de admin **sem** a
  anotação exige `ADMINISTRADOR` (fechado por padrão). Conferida pelo `PermissaoInterceptor` nas rotas
  `/app/admin/**` (sessão) e em toda a `/api/v1/**` (escopos do token); em `/app/corretor` não confere.
- As permissões são lidas do banco **a cada requisição** (`ContaAtivaFilter` na sessão, `ApiTokenAuthenticationFilter`
  no token): tirar uma permissão vale na hora. O token de um administrador vale pelos escopos dele limitados às
  permissões do dono (ver "Permissões do token" acima).
- Pessoas (`/app/admin/usuarios`): a permissão depende do tipo da conta alvo (`AcessoUsuarios`): dados → `_UPDATE`,
  senha → `_PASS`, situação → `_DISABLE`, exclusão LGPD → `_DELETE`.
- Travas: ninguém altera as **próprias** permissões; só se concede ou retira o que se tem (`ADMINISTRADOR`, só quem é
  `ADMINISTRADOR`); só se edita/troca a senha/desativa/exclui um administrador que não tenha permissões a mais que
  você; nunca fica sem nenhum `ADMINISTRADOR` ativo. Toda mudança vai para a auditoria da conta (abaixo).

### Auditoria das contas (histórico)
- Tabela `usuario_auditoria` (V51, substituiu `permissao_historico`): cada evento da conta com autor, origem
  (`ADMIN`, `PROPRIO`, `MODERACAO`, `SISTEMA`), IP, resumo e detalhes em JSON (campos com antes/depois, permissões
  concedidas/retiradas, observação). Senhas nunca entram, só o fato de terem sido trocadas.
- Eventos (`EventoConta`): cadastro, edição (pelo admin ou em Meus dados), senha alterada (pelo próprio), senha
  redefinida (pelo admin), senha recuperada (reservado: o site ainda não tem "esqueci minha senha"), desativação,
  reativação, banimento (moderação), tipo de conta, permissões, token criado/alterado/revogado, remoção pedida/cancelada.
- Gravado por `AuditoriaUsuarioService` na mesma transação da alteração. **Mudou algo da conta em código novo?
  registre o evento.** Quem pode ver a conta (`<TIPO>_LIST`) vê o histórico dela.

## Documentação da API (Swagger)
- `/api/docs` (Swagger UI) e `/api/docs/openapi.json` (springdoc 3). Fora de `/api/v1`, então abre sem token; o
  "Authorize" pede o token `imv_…` para testar as chamadas.
- Só a API aberta (`/api/v1/**`); a `/app/**` é do front e não entra. Operações agrupadas por recurso (Imóveis,
  Contato com o anunciante, Anúncios, Contatos recebidos, Relatórios e estatísticas) em `OpenApiConfig`.
- Definições: **Corretores e imobiliárias** (consulta + `/api/v1/corretor/**`, sempre) e **Administração**
  (`/api/v1/admin/**`, com a permissão de cada operação), esta só com `APP_API_DOCS_ADMIN=true` (padrão `false` em
  produção, ligada no perfil dev).
- Liga/desliga em `/admin/configuracoes` > Regras > Integrações (`documentacao_api`, V50): desligada, `/api/docs/**`
  responde 404 (`DocumentacaoApiFilter`); a API continua funcionando.
- Endpoint novo da API aberta: dê um `@Operation(summary = "…")` em português; o grupo vem do caminho.
- Avisos de moderação vão só para quem tem `DENUNCIAS_LIST` (ou `ADMINISTRADOR`).

## Principais rotas

| Método e rota | Quem |
|---|---|
| `GET /app/public/imoveis` (+ `/api/v1/imoveis`) — busca com filtros `finalidade, tipo, uf, cidade, bairro, quartos, vagas, precoMin, precoMax, areaMin, q, ordem, page, size` | público / token |
| `GET /app/public/imoveis/{id}`, `/destaques`, `/opcoes`, `/contagem-tipos`, `/mapa`, `/{id}/similares` | público |
| `POST /app/public/imoveis/{id}/contato` | público |
| `GET /app/public/previa/imovel/{id}` — HTML só com tags Open Graph (foto de capa, título, valor) para a prévia de link; o nginx manda para cá apenas os robôs de prévia (WhatsApp, Facebook, X…) que pedem `/imovel/{id}/…` | público |
| `GET/POST /app/corretor/imoveis`, `GET/PUT/DELETE /app/corretor/imoveis/{id}`, `PATCH .../status` | corretor |
| `GET /app/corretor/contatos`, `PATCH /app/corretor/contatos/{id}?lido=` | corretor |
| `GET /app/corretor/anuncios/estatisticas`, `GET /app/corretor/anuncios/painel?dias=7\|30\|90` (gráficos: visitas/contatos por dia, por região, tipo, finalidade e mais vistos; no admin, também por anunciante) | corretor |
| as mesmas rotas em `/app/admin/...` | admin (todos os anúncios) |
| `GET /app/public/financeiras` (ativas), `GET/POST /app/admin/financeiras`, `PUT/DELETE /app/admin/financeiras/{id}` — bancos e regras da simulação; no `ImovelForm`, `financeirasTodas` + `financeiras` (ids) valem quando `aceitaFinanciamento`; o `ImovelDetalhe` traz `financeiras` (ativas, só venda) para o botão de simular | público / admin |
| `GET /app/conta/painel` (painel do cliente: contatos enviados, atividade por mês, recomendados, vistos, novidades, quedas de preço, favoritos financiáveis), `GET /app/conta/favoritos/quedas`, `GET /app/conta/favoritos/comparar?ids=1,2,3` (detalhes de até 4 favoritos do próprio usuário, sem contar visita) | logado |
| `GET /app/admin/dashboard?dias=` (inclui novos cadastros por dia), `GET/POST/PUT/DELETE /app/admin/usuarios` (DELETE só desativa; `GET ?tipo=CLIENTE\|ANUNCIANTE\|ADMIN` lista um tipo de conta, cada conta em uma só lista — usado pelas três telas de pessoas do front), `DELETE /app/admin/usuarios/{id}/definitivo` (exclusão LGPD: apaga a conta e os dados), `PUT /app/admin/usuarios/{id}/permissoes` (`{permissoes: [...]}`, substitui todas), `GET /app/admin/usuarios/{id}/historico?evento=&page=&size=` (auditoria da conta, paginada); o `UsuarioAdminForm` aceita `adicionais` (foto, cargo, WhatsApp, e-mail de contato, observações e endereço; ausente não mexe) | admin |
| `GET /app/public/configuracao`, `PUT /app/admin/configuracao` | público / admin |
| `GET /app/public/documentos`, `GET /app/public/documentos/{slug}`, `GET /app/public/documentos/cadastro?perfil=` — termos de uso, privacidade (LGPD), código de conduta… | público |
| `GET /app/conta/documentos/pendentes`, `POST /app/conta/documentos/aceites` — aceite obrigatório de quem já tem conta (registra versão, data e IP) | logado |
| `GET/POST /app/admin/documentos`, `GET/PUT/DELETE /app/admin/documentos/{id}` (exclusão lógica), `PATCH .../situacao`, `POST .../restaurar`, `GET .../versoes[/{versao}]` | admin |
| `POST /app/auth/registro` aceita `aceites: [{documentoId, versao}]`; documentos com aceite no cadastro são obrigatórios | público |
| `GET/PUT /app/conta/perfil`, `PUT /app/conta/senha`, `/app/conta/favoritos` | logado |
| `GET /app/conta/vistos`, `DELETE /app/conta/vistos[/{imovelId}]` — histórico "Vistos recentemente" (regra `vistosRecentes`) | logado |
| `GET/POST /app/conta/visitas`, `POST /app/conta/visitas/{id}/aceitar\|cancelar` — visitas pedidas pelo cliente | logado |
| `GET /app/corretor/visitas`, `POST /app/corretor/visitas/{id}/confirmar\|recusar\|propor\|cancelar` — visitas aos anúncios | corretor |
| `GET /app/public/imoveis/{id}/visitas/horarios` — horários livres (expediente do calendário, blocos de 1 h; regra `agendamentoVisita`) | público |
| `GET /app/{corretor\|admin}/imoveis/{id}/relatorio?dias=` — relatório do anúncio (regra `relatorioAnuncio`; admin sempre) | dono ou admin |
| `GET /app/{corretor\|admin}/contatos?etapa=`, `GET .../contatos/etapas`, `PATCH .../contatos/{id}/etapa` — etapas e anotações dos contatos (regra `etapasContatos`) | dono |
| `GET /sitemap.xml`, `GET /robots.txt` (nginx → `/app/public/sitemap.xml` e `/app/public/robots.txt`; regra `sitemapSeo`) | público |
| `GET/POST/DELETE /app/conta/exclusao` — "Remover conta": situação, pedido (com a senha) e desistência; a tarefa das 03:00 (`ExclusaoContaAgendamento`, `app.exclusao-conta.cron`) apaga as contas vencidas | logado |
| `/app/conta/tokens` (+ `/escopos`, `/{id}/escopos`) | corretor / admin (clientes não têm token) |
| `POST /app/uploads` (multipart `arquivo`) | corretor / admin |
