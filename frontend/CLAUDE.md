# Frontend — regras do Angular

Você é especialista em TypeScript, Angular e aplicações web escaláveis. Escreva código funcional, de fácil
manutenção, performático e acessível, seguindo as boas práticas de Angular e TypeScript.

Stack: **Angular 21** (zoneless, standalone) · **PrimeNG 21** (tema Aura via `@primeuix/themes`) · Tailwind 4 +
`tailwindcss-primeui` · base Sakai NG · Leaflet (mapa) · pusher-js (tempo real) · Quill (editor) · date-fns.

## Estrutura

```
src/
├── app.config.ts / app.routes.ts   # providers globais e rotas (lazy com loadComponent)
├── environments/                   # apiUrl, demoFallback
└── app/
    ├── site/      # área pública
    ├── conta/     # área logada (cliente/corretor)
    ├── admin/     # administração
    ├── layout/    # shell, topo, menu, tema (Sakai)
    ├── shared/    # componentes, diretivas e páginas reutilizáveis
    └── core/
        ├── services/      # um service por domínio (imovel, auth, conta, moderacao…) sobre ApiService
        ├── models/        # models.ts — tipos espelhando os DTOs do backend
        ├── guards/        # perfil.guard.ts
        ├── interceptors/  # demo.interceptor.ts
        ├── demo/          # backend falso do modo demonstração
        └── pipes/
```

- Imports com alias `@/` (ex.: `@/app/core/services/api.service`).
- Chamadas HTTP sempre via `ApiService` (já usa `environment.apiUrl` e `withCredentials`). CSRF é tratado pelo
  `withXsrfConfiguration` — não envie o token manualmente.
- Endpoint novo: atualize `core/models/models.ts`, o service do domínio **e** `core/demo` (o modo demonstração precisa
  responder a ele).
- Textos da interface em português do Brasil; `LOCALE_ID` é `pt-BR`.

## TypeScript

- Tipagem estrita; prefira inferência quando o tipo for óbvio.
- Evite `any`; use `unknown` quando o tipo for incerto.

## Angular (versão 21 — não usar APIs exclusivas da v22+)

- Componentes standalone; **não** escreva `standalone: true` (já é o padrão).
- A aplicação é **zoneless** (`provideZonelessChangeDetection`): estado de tela em signals; nada de depender de
  zone.js/`setTimeout` para atualizar a view.
- Rotas de feature com lazy loading (`loadComponent`/`loadChildren`).
- Não use `@HostBinding`/`@HostListener`; use o objeto `host` do decorator.
- Use `NgOptimizedImage` para imagens estáticas (não funciona com base64 inline).
- Services singleton com `@Injectable({ providedIn: 'root' })` e `inject()` — o decorator `@Service` é da v22, não
  existe aqui.

### Componentes

- Pequenos e com responsabilidade única.
- `input()`, `output()` e `model()` em vez de decorators.
- `computed()` para estado derivado; `linkedSignal()` para estado derivado de várias fontes que precisa ser editável.
- Templates inline para componentes pequenos; caminhos relativos para template/estilo externos.
- Formulários: **Reactive Forms** (Signal Forms ainda é experimental na v21 — só usar se pedido).
- Não use `ngClass`/`ngStyle`; use bindings `[class]`/`[style]`.
- Não importe `CommonModule`; importe só as diretivas e pipes usados.

### Estado

- Signals para estado local; transformações puras e previsíveis.
- Use `set`/`update`, nunca `mutate`.

### Templates

- Simples, sem lógica complexa.
- Controle de fluxo nativo (`@if`, `@for` com `track`, `@switch`).
- `async` pipe para observables (ou `toSignal`).
- Não presuma globais como `new Date()` disponíveis no template.

### Formulários e teclado do celular (regra: todo campo novo)

Todo campo de digitação precisa abrir o teclado certo no celular. Ao criar ou alterar um form:

- Marque o tipo do campo com a diretiva `appTeclado` (`shared/directives/teclado.ts`), inclusive em componentes do
  PrimeNG (`p-inputmask`, `p-password`, `p-autocomplete`): ela põe os atributos no `<input>` de dentro. **Não** escreva
  `inputmode` direto num componente do PrimeNG — ele não repassa e o atributo fica sem efeito.

  | Campo | Marcação |
  |---|---|
  | CPF, CNPJ, CEP, horário, código numérico (com máscara) | `appTeclado="numerico"` (nunca `type="number"` com máscara) |
  | telefone / WhatsApp | `app-telefone-input` (já usa `type="tel"`) |
  | e-mail | `type="email"` + `appTeclado="email"` + `autocomplete` (`email`, ou `username` no login) |
  | site, link, rede social em URL | `type="url"` (se só aceitar URL absoluta) + `appTeclado="url"` |
  | busca/filtro | `appTeclado="busca"` (Enter vira "Buscar") |
  | nome de pessoa/empresa, rua, bairro, cidade | `appTeclado="nome"` + `autocomplete` (`name`, `organization`, `address-line1`, `address-level2`…) |
  | CRECI, slug, @usuário, cor hexadecimal | `appTeclado="codigo"` |
  | senha | `p-password` com `appTeclado="senha"` + `autocomplete` (`current-password` / `new-password`) |
  | valores e quantidades | `p-inputnumber` (já abre o teclado numérico) |
  | texto livre / textarea | nada (o padrão do teclado já serve) |

- A tecla Enter ("Próximo" / "Ir") é automática: o `TecladoMobileService` (iniciado em `app.config.ts`) põe
  `enterkeyhint="next"` em cada campo que tem outro depois dele no mesmo `<form>` (ou diálogo) e `"go"` no último; em
  tela de toque o Enter leva ao próximo campo. Para isso, mantenha os campos dentro de um `<form>` com o botão de envio
  `type="submit"`. Só escreva `enterkeyhint` à mão para mudar o padrão (ex.: `"send"` num chat) — o serviço respeita.
- Formulário em que o admin preenche dados **de outra pessoa** (ex.: usuários): `autocomplete="off"` nos campos de
  nome/e-mail, para o navegador não preencher com os dados do próprio admin.

## PrimeNG 21

- Use o MCP `primeng` (`get_component`, `get_example`, `validate_usage`) antes de usar um componente que ainda não
  aparece no projeto, e siga estritamente as APIs, estilos e padrões da **v21**.
- Overlays são anexados ao `body` (`overlayAppendTo: 'body'` em `app.config.ts`) — não sobrescreva por componente sem
  motivo.
- Modo escuro usa a classe `.app-dark`; cores via tokens do tema/Tailwind (`primary`, `surface-*`), nunca hex fixo,
  porque o administrador e o visitante podem trocar cor primária, surface e preset.
- Traduções globais do PrimeNG ficam em `app.config.ts`.

## Permissões da administração

- O admin logado tem permissões (`AuthService.permissoes()` / `auth.tem('CONFIG_UPDATE')`; `ADMINISTRADOR` vale por
  todas). O backend confere tudo; no front elas só escondem o que a pessoa não pode usar.
- Rota nova em `/admin`: `canActivate: [permissaoGuard('X_LIST')]`; item novo no menu admin (`app.menu.ts`) com
  `se(tem('X_LIST'), …)`; botões de criar/editar/excluir condicionados à permissão da ação.
- Catálogo exibido na edição do administrador (grupos, rótulos e tooltip de cada permissão):
  `core/models/permissoes.ts`. Endpoint novo de admin também entra em `core/demo/demo-permissoes.ts`.
- Tokens da API têm permissões próprias (escopos), escolhidas com `app-escopos-token`; catálogo e regra (espelho de
  `EscoposToken.java`) em `core/models/escopos-token.ts`.

## Acessibilidade

- DEVE passar em todas as verificações do AXE.
- DEVE seguir os mínimos WCAG AA: foco, contraste de cor e atributos ARIA.

## Ferramentas e comandos

- MCP `angular-cli`: `get_best_practices`, `search_documentation` e `run_target` para build/lint.
- MCP `webstorm`: problemas do arquivo, lint e rename refactoring.
- Comandos: `npm start` (4200, proxy para 8080), `npm run build`, `npm run format` (Prettier), `npm run lint` (ESLint 9, config "flat" em `eslint.config.js` com angular-eslint e typescript-eslint; `npm run lint:fix` corrige o automático).
