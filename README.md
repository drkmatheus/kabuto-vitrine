# Restaurante Kabuto — vitrine digital com CMS próprio - Projeto de trabalho para a Uninter para meu curso de ADS

Vitrine pública de um restaurante (página inicial, cardápio) e painel administrativo (`/admin`) para
gerenciar o catálogo. **Não há** carrinho, pedidos, pagamentos, cadastro de clientes nem banco de dados
de produtos: o catálogo é um arquivo JSON versionado no GitHub.

| Camada | Tecnologia |
| --- | --- |
| Frontend | React 19 + TypeScript + Vite + Tailwind CSS |
| Hospedagem | Cloudflare Pages |
| Servidor | Cloudflare Pages Functions (`functions/`) |
| Login | Supabase Auth (e-mail e senha, contas criadas manualmente) |
| Catálogo | `public/catalog.json` no GitHub |

## Como uma alteração chega à vitrine

```
Painel (/admin)  →  Pages Function  →  GitHub (commit)  →  Cloudflare Pages (deploy)  →  Vitrine
 rascunho local      valida sessão,       grava o              reconstrói o site          /catalog.json
                     permissão e dados    catalog.json         (alguns minutos)           atualizado
```

1. O administrador edita produtos; tudo fica **em rascunho no navegador** até publicar.
   A foto do prato é escolhida no próprio formulário (veja [Fotos dos pratos](#fotos-dos-pratos)).
2. Ao publicar, a Function confere a sessão (Supabase), a permissão (`ADMIN_USER_IDS`) e valida o
   conteúdo com o mesmo schema do frontend. O catálogo e as fotos novas entram em **um único commit**.
3. Se o arquivo mudou no GitHub depois que o painel o carregou, a Function responde **409** em vez de
   sobrescrever; o painel reaplica o rascunho sobre a versão mais recente e pede nova revisão.
4. O painel diz "salvo" assim que o commit é confirmado, mas só diz "vitrine atualizada" quando o
   `/catalog.json` público realmente mudou.

## Rodar localmente

```bash
npm install
cp .env.example .env          # preencha VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY
npm run dev                   # http://localhost:5173  (vitrine, login, painel)
```

A vitrine funciona só com `npm run dev`. O painel precisa de Supabase e da Function (o `npm run dev`
não serve `/api`: o login funciona, mas carregar o catálogo, enviar fotos e publicar não):

```bash
cp .dev.vars.example .dev.vars   # preencha (ver tabela abaixo)
npm run cf:dev                   # build + Pages Functions locais em http://localhost:8788
```

Scripts: `npm run lint` · `npm test` · `npm run typecheck` · `npm run build` · `npm run check` (tudo).

## Variáveis de ambiente

**Públicas** (frontend, prefixo `VITE_`; ficam visíveis no navegador — nunca coloque segredos):

| Variável | Para quê |
| --- | --- |
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` | Login. Só URL e chave *anon/publishable*. |
| `VITE_DEMO_CONTENT` | `true` mostra o aviso "conteúdo de demonstração". Use `false` com o catálogo real. |
| `VITE_CONTACT_WHATSAPP`, `VITE_CONTACT_EMAIL` | Botão "Fale conosco". Sem valor, o botão/faixa não aparece. |
| `VITE_SOCIAL_INSTAGRAM`, `VITE_SOCIAL_FACEBOOK` | Ícones no rodapé (só `https://`). Sem valor, não aparecem. |

**Servidor** (Pages Functions; `.dev.vars` local, *Secrets* no Cloudflare; nunca vão ao navegador):

| Variável | Para quê |
| --- | --- |
| `SUPABASE_URL`, `SUPABASE_ANON_KEY` | A Function valida o token de sessão no Supabase. |
| `ADMIN_USER_IDS` | UUIDs (separados por vírgula) autorizados a publicar. **Só UUID, nunca e-mail.** |
| `GITHUB_TOKEN` | Fine-grained PAT do repositório, permissão *Contents: Read and write*. |
| `GITHUB_OWNER`, `GITHUB_REPO`, `GITHUB_BRANCH` | Destino do commit (`main` por padrão). |
| `ALLOWED_ORIGIN` | Origens extras aceitas pela API (ex.: `http://localhost:5173`). |

O arquivo alterado é fixo no código (`public/catalog.json`); o cliente nunca escolhe repositório,
branch ou caminho. Sem qualquer variável obrigatória válida, a API se recusa a funcionar.

## Configuração única (passos manuais)

Estes passos dependem de contas e consoles externos e **não** podem ser feitos pelo código.

**1. GitHub (T03).** Crie o repositório, faça o primeiro commit e o push.

**2. Supabase (T23–T25).**
1. Crie um projeto e anote a URL e a chave *anon* (Project Settings → API).
2. Authentication → Providers → Email: habilite; **desligue** "Allow new users to sign up".
3. Authentication → URL Configuration: em *Redirect URLs* adicione
   `https://SEU-SITE/redefinir-senha` (e `http://localhost:5173/redefinir-senha` para testes).
4. Authentication → Users → *Add user*: crie a conta do administrador e copie o **User UID**.

**3. Token do GitHub (T44).** Settings → Developer settings → Fine-grained tokens: acesso apenas a
*este* repositório, permissão *Contents: Read and write* (nenhuma outra). Guarde como `GITHUB_TOKEN`.

**4. Cloudflare Pages (T68–T69).**
1. Create → Pages → conectar ao repositório; branch de produção `main`.
2. Build command `npm run build`; output directory `dist`.
3. Variables and Secrets: cadastre as `VITE_*` (plaintext) e as de servidor da tabela acima
   (*Secret* para `GITHUB_TOKEN`, `SUPABASE_ANON_KEY` e `ADMIN_USER_IDS`), nos ambientes *Production*
   e *Preview*.
4. Cada publicação do painel vira um commit em `main`, que dispara o deploy automaticamente.

## Segurança

- Nada no navegador concede permissão: a rota `/admin` é protegida no frontend só para navegação.
  Quem decide é a Function (sessão válida **e** UUID em `ADMIN_USER_IDS`).
- Corpo da requisição limitado a 512 KB (medido em bytes, em fluxo), schema estrito (campos extras
  são recusados), no máximo 500 produtos / 100 categorias, `imagePath` restrito a `/images/catalog/`.
- Sem CORS aberto; `Origin` desconhecida é recusada; só `GET` e `POST` (e só `POST` no upload de foto).
- Upload de foto (`/api/admin/images`): mesma sessão e permissão da publicação; só `image/jpeg` de até
  400 KB, conferido pelo tipo declarado **e** pela assinatura do arquivo; o nome vem do conteúdo (o
  cliente não escolhe nome nem pasta). SVG nunca é aceito, porque pode carregar script.
- O token do GitHub só existe no ambiente do servidor: não vai ao navegador, ao JSON, aos logs
  (só códigos de status) nem ao repositório. `.env`, `.dev.vars` e afins estão no `.gitignore`.
- Cabeçalhos em `public/_headers`: CSP restritiva (sem `unsafe-inline`, sem terceiros), `nosniff`,
  `frame-ancestors 'none'`, etc. Fontes são servidas pelo próprio site.

## Fotos dos pratos

Quem administra o cardápio não precisa saber de arquivos, pastas nem formatos: no formulário do prato,
**Escolher foto** (ou **Trocar foto**), selecionar a imagem e pronto.

1. O navegador **reduz a foto** (até 1200 px) e a grava como JPEG leve (em geral abaixo de 300 KB),
   mesmo que a original seja uma foto de celular de vários MB. Isso também descarta os metadados da
   câmera, como a localização GPS. Aceita JPG, PNG e WebP; a orientação da câmera é respeitada.
2. A foto é enviada na hora para o GitHub como um arquivo solto (*blob*): **não cria commit nem
   dispara deploy**. A prévia aparece no formulário, na lista e no resumo de publicação.
3. Ao **publicar**, o catálogo e as fotos novas entram no **mesmo commit** e há um único deploy. Assim a
   vitrine nunca aponta para uma foto que ainda não existe. Foto enviada e depois abandonada (outra foto
   escolhida, alterações descartadas) nunca chega ao repositório.

- O arquivo vira `public/images/catalog/img-<12 caracteres>.jpg`, com o nome derivado do conteúdo. Uma
  foto nova nunca reaproveita o nome (nem o cache de um dia) de outra; a mesma foto sempre dá o mesmo nome.
- Fotos que deixam de ser usadas **não são apagadas** do repositório (o painel não exclui arquivos).
  Se quiser limpar, apague-as direto no GitHub.
- O formulário não tem mais campo de caminho. Imagens colocadas à mão em `public/images/catalog/` (como
  as ilustrações de demonstração) continuam funcionando se estiverem referenciadas no `catalog.json`.
- Precisa da Function: use `npm run cf:dev` (ou o site publicado), não `npm run dev`.

## Conteúdo de demonstração

- **O conteúdo atual é de demonstração**: pratos, preços e ilustrações fictícios (cada imagem traz o
  texto "imagem ilustrativa"). Antes de publicar de verdade, troque pelas fotos e dados
  **autorizados pelo restaurante**, edite pelo painel e defina `VITE_DEMO_CONTENT=false`.
- `npm run demo:images` regenera as ilustrações de demonstração. **Não** rode
  `node scripts/generate-demo-catalog.mjs --catalog` depois que o painel passar a gerenciar o
  catálogo: ele sobrescreve `public/catalog.json`.
- Categorias são fixas no `catalog.json` (o painel não cria nem renomeia categorias).

## Acessibilidade

HTML semântico e landmarks, link "Ir para o conteúdo", foco visível e gerenciado entre páginas, menu
móvel e diálogos acessíveis por teclado (elemento `<dialog>` nativo), formulários com rótulo,
resumo de erros e `aria-describedby`, textos alternativos, estados anunciados (`role="status"`/`alert`),
informação nunca só por cor e `prefers-reduced-motion`. Os pares de cores são verificados por teste
contra o WCAG 2.2 AA (`src/design/contrast.test.ts`). Auditado com axe-core em todas as telas, em
desktop e a 320 px de largura.

## Estrutura

```
functions/            Pages Functions: api/admin/catalog.ts (ler/publicar), api/admin/images.ts (upload
                      de foto) e funções auxiliares em _shared/
public/               catalog.json, imagens, favicon e _headers
scripts/              gerador do conteúdo de demonstração
src/
  admin/              estado do painel (reducer, provider, verificação de deploy)
  components/         ui/, layout/, catalog/, admin/, auth/, art/
  config/             identidade e contatos do site
  design/             paleta de cores e teste de contraste
  domain/             modelo, validação, consultas, rascunho e contrato da API (puros e testados)
  lib/                clientes (catálogo, API admin), autenticação, preparo da foto (imageProcessing)
  pages/              rotas públicas, login, redefinição de senha e pages/admin/
tests/functions/      testes das Pages Functions
```
