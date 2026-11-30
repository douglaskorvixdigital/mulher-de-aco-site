# Publicação e conexão do domínio — A Mulher de Aço

> **Situação em 29/11/2026:** site publicado (versão do commit `ea9b692`); leitura de Editions, Events,
> WomenOfSteel e Partners restrita a `CMS_EDITOR`; coleção `Podcasts` criada com as mesmas permissões de
> Stories. Os passos das seções 1, 2 (coleções) e 8.1 abaixo já foram executados. Faltam domínio, SEO no
> painel e Search Console.

Roteiro da última etapa. Nada aqui foi executado em produção; cada passo marcado 🔐 precisa de
autorização explícita. Site Wix: `8c9a942e-d5ab-48d3-b0f6-26e0ee2e1c3c`.

## 0. Ambiente de validação (pronto)

`npx wix preview` sobe o build para os servidores da Wix numa URL própria, **sem publicar o site**
([docs](https://dev.wix.com/docs/wix-cli/cli-for-headless/command-reference/project-commands/preview)).
Cada preview fica congelado na versão em que foi criado.

- Preview atual: https://ksgwnx-headless-sbluqcdbhzn-douglascarv2108-140f.wix-site-host.com
- Ele lê **os dados reais** do site (mesmo CMS, mesma loja). Não envie formulários, newsletter
  nem pedidos por ele: seriam gravados de verdade.
- Gerar outro preview depois de qualquer mudança:
  ```
  npm run build:release
  npx wix preview
  ```

## 1. Publicação 🔐

1. Commit das mudanças na branch `feat/astro-wix-headless` (a `main` fica intacta).
2. `npm run typecheck` e `npm test` (unitários + integração do admin).
3. `npm run build:release` — sempre este, nunca `astro build` sozinho: ele remove
   `dist/server/.dev.vars`, que o build gera com os segredos locais.
4. `npx wix release -c "<comentário>"` — publica o site
   ([docs](https://dev.wix.com/docs/wix-cli/cli-for-headless/command-reference/project-commands/release)).
5. Conferir no site publicado as verificações da seção 7.

**Vão na publicação:** `src/` (páginas, admin, API, componentes, lib), `public/`, `package.json` /
`package-lock.json`, `astro.config.mjs`. **Não vão:** `.env.local`, `dist/` (é gerado), `.wix/`,
`.test-build/`, `.playwright-mcp/`, `tests/`, `docs/`, `content/` (só entram no git).

## 2. Proteção do conteúdo privado 🔐 (logo depois da publicação)

Hoje um visitante anônimo lê pela API pública da Wix o `flipbookUrl` da coleção Editions e os
itens de exemplo de Events e WomenOfSteel. O código novo lê tudo pelo servidor com
`auth.elevate()` — comprovado no preview: Stories já tem leitura restrita e funciona. Por isso
a restrição só pode ser feita **depois** que a versão nova estiver no ar (a versão antiga lê
essas coleções pelo navegador e quebraria).

Estado lido em 26/11/2026 (`GET /wix-data/v1/permissions`):

| Coleção | itemRead hoje | Alvo |
|---|---|---|
| Editions | `ANYONE` | `CMS_EDITOR` |
| Events | conferir | `CMS_EDITOR` |
| WomenOfSteel | conferir | `CMS_EDITOR` |
| Partners | conferir | `CMS_EDITOR` |
| Stories (referência) | `CMS_EDITOR` | — |

Pelo painel: CMS → coleção → Permissões → "Quem pode ver o conteúdo" = equipe/administradores.
Ou pela API ([Update Permissions](https://dev.wix.com/docs/api-reference/business-solutions/cms/collection-management/data-permissions/update-permissions)),
com o token gerado na própria linha de comando (nunca salvo em arquivo):

```
curl -X POST 'https://www.wixapis.com/wix-data/v1/permissions' \
  -H 'Content-Type: application/json' \
  -H "Authorization: $(npx -y @wix/cli@latest token --site 8c9a942e-d5ab-48d3-b0f6-26e0ee2e1c3c)" \
  -d '{"dataPermissions":{"id":"Editions","itemRead":"CMS_EDITOR","itemInsert":"CMS_EDITOR","itemUpdate":"CMS_EDITOR","itemRemove":"CMS_EDITOR"}}'
```

Repetir para Events, WomenOfSteel e Partners (ler antes com `GET ...?data_collection_id=<id>`
para manter insert/update/remove como estão). Confirmar com `npm run test:exposure`: todas as
coleções devem responder "not readable".

Fora do código, também 🔐:
- **Heyzine:** deixar o flipbook privado ou com senha — quem já tem o link abre a revista.
- **Posts de exemplo do Wix Blog** ("[Placeholder] …"): o site já responde 404 para eles, mas o
  sitemap gerado pela Wix ainda os lista. Despublicar no painel do Blog quando decidir.

## 3. Domínio e SSL 🔐

1. Painel Wix → **Domínios** → conectar `amulherdeaco.com` (seguir os registros DNS ou
   servidores de nome que o próprio painel indicar — não usar valores de memória).
2. Escolher a versão principal (`www.amulherdeaco.com`); a Wix redireciona a outra.
3. SSL: a Wix emite o certificado sozinha depois da conexão (usa
   `/.well-known/acme-challenge/*`). Aguardar o cadeado antes de divulgar.
4. Redirects antigos já estão no código: `/blog`, `/blog/category/*`, `/blog/tag/*` → `/stories` (301).

## 4. Canonical, SEO e sitemap

- **Canonical / og:url / sitemap** usam o domínio real automaticamente (lido de
  `x-wix-forwarded-url`). Nada a configurar.
- **Títulos duplicados:** a plataforma Wix injeta um segundo `<title>` ("Página | A Mulher de
  Aço") em todas as páginas ([docs](https://dev.wix.com/docs/go-headless/wix-managed-headless/full-integration-astro/feature-guides/seo/manage-seo-for-main-pages)).
  O nosso vem antes e é o que os navegadores usam. Para alinhar: painel → SEO & GEO → SEO
  Settings → Main Pages → ajustar o título de cada página (só aparece após a 1ª publicação).
- **Sitemaps:** a Wix reserva `/sitemap.xml` (índice dela: páginas fixas + produtos + blog). As
  matérias, edições, eventos e perfis ficam no sitemap do portal, em **`/sitemap-index.xml`**.
- **robots.txt** é da Wix e aponta só para `/sitemap.xml`. No painel → SEO & GEO → Robots.txt
  Editor, acrescentar: `Sitemap: https://www.amulherdeaco.com/sitemap-index.xml`.
- **Produto:** a descrição de SEO já vem da descrição do produto na loja. Para um texto próprio:
  painel → Loja → produto → SEO.

## 5. Google Search Console

1. Adicionar a propriedade `amulherdeaco.com` (verificação por DNS ou pela tela de verificação
   de sites do painel de SEO da Wix).
2. Enviar `https://www.amulherdeaco.com/sitemap.xml` **e** `https://www.amulherdeaco.com/sitemap-index.xml`.
3. Inspecionar a Home e uma matéria; pedir indexação.

## 6. Variáveis de ambiente

Locais (`.env.local`, fora do git, preenchido por `npx wix env pull`): `WIX_CLIENT_ID`,
`WIX_CLIENT_INSTANCE_ID`, `WIX_CLIENT_PUBLIC_KEY`, `WIX_CLIENT_SECRET`, `WIX_CLOUD_PROVIDER`.
Na hospedagem Wix elas são fornecidas pela própria plataforma — nada a configurar no deploy.
Nenhum segredo vai para o código do navegador (verificado no build).

## 7. Verificações pós-publicação

```
# rotas (esperado 200; /nope 404; /admin/dashboard 302)
for u in / /stories /magazine /women-of-steel /events /partnerships /about /about-the-founder /contact /shop /sitemap-index.xml /admin/dashboard /nope; do curl -s -o /dev/null -w "%{http_code} $u\n" https://www.amulherdeaco.com$u; done
# e-book fora das páginas (esperado 0)
curl -s https://www.amulherdeaco.com/magazine | grep -ciE "heyzine|flipbook"
# segredos não servidos (esperado 404/403)
curl -s -o /dev/null -w "%{http_code}\n" https://www.amulherdeaco.com/.dev.vars
# API pública da Wix fechada (depois da seção 2)
npm run test:exposure
```

- [ ] Intro abre para visitante novo e não volta para quem já entrou; site clicável.
- [ ] Botão "Get your copy" leva ao produto; carrinho abre o checkout da Wix (sem comprar).
- [ ] Login de um membro da equipe em `/admin/login` → painel; editor não publica, admin publica.
- [ ] Canonical da Home = `https://www.amulherdeaco.com/`.
- [ ] Cadeado SSL nas duas versões do domínio.

## 8. Gestão de conteúdo pelo site (Magazine, Events, Podcast, Shop, Subjects) 🔐

Implementado e testado localmente (mocks); nada disso foi aplicado em produção.

1. **Criar a coleção `Podcasts`** (única estrutura nova). Painel → CMS → Criar coleção →
   ID exatamente `Podcasts`. Permissões iguais às de `Stories` (leitura: equipe/`CMS_EDITOR`;
   inserir/editar/apagar: equipe). Os campos não precisam ser declarados (a Wix Data aceita os
   campos que o admin grava), mas declará-los melhora a visão no painel: `title`, `slug`,
   `status`, `description`, `guestName`, `guestInfo`, `cover`, `audioFile`, `audioUrl`,
   `videoUrl`, `spotifyUrl`, `appleUrl`, `youtubeUrl`, `otherLinks`, `episodeNumber`, `season`,
   `duration`, `recordedOn`, `publishAt`, `timeZone`, `featured`, `order`, `seoTitle`,
   `seoDescription`. Até a coleção existir, a seção Podcast mostra o estado vazio.
2. **Campos novos em coleções existentes** (sem migração, nada é apagado): Editions
   (`readUrl`, `purchaseUrl`, `order`), Events (`format`, `category`, `order`), Stories
   (`excerpt`, `gallery`, `tags`, `ogImage`, `order`). Eventos antigos com `isOnline` continuam
   aparecendo como "Online".
3. **Validar com a sessão real de um administrador** (no preview ou no site publicado):
   - "Add new magazine / event / podcast / article" na página pública → editor → Save draft →
     Preview → Publish → aparece na página → Unpublish → some → Delete.
   - "Add new product" em /shop → Save draft (oculto na loja) → Preview → Publish → aparece na
     loja e vai ao carrinho → Unpublish. **Usar um produto de teste e apagá-lo depois.**
   - Upload de imagem e de áudio (MP3 até 20 MB) pela biblioteca de mídia.
   As chamadas à Wix Stores (criar/editar/apagar produto, categorias, estoque) seguem a
   documentação oficial, mas só foram exercitadas contra dublês — esta validação é obrigatória.
