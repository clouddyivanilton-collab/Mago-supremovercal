# MAGO SUPREMO na Vercel

Esta pasta é uma cópia preparada para publicação na Vercel. O projeto usa Vite no frontend e Express/tRPC em uma função serverless.

## Estrutura que deve ser enviada ao GitHub

O **Root Directory** do projeto na Vercel deve ser a raiz deste repositório, o mesmo nível onde estão estes arquivos:

```text
api/
  [...path].ts              obrigatório: handler serverless /api/*
client/
  index.html
  public/
  src/
drizzle/
  schema.ts
  *.sql                     migrações do banco
server/
  _core/
  auth.ts
  db.ts
  filmes.ts
  jogos.ts
  routers.ts
  series.ts
  speech.ts
  video.ts
shared/
package.json
pnpm-lock.yaml
pnpm-workspace.yaml
vite.config.ts
tsconfig.json
vercel.json                 obrigatório
Dockerfile                  opcional na Vercel, útil para deploy Docker
```

Também podem ser enviados `requirements.md`, `architecture.md`, `app.config.ts`, `components.json`, `patches/` e `mobile/`. Eles não devem ser removidos porque fazem parte do projeto completo. Não mova apenas `client/` para a Vercel: isso causa falhas `ENOENT` e deixa as rotas do backend ausentes.

## Configuração do projeto na Vercel

- **Root Directory:** raiz do repositório, sem apontar para `client`.
- **Framework Preset:** Other.
- **Install Command:** `corepack enable && pnpm install --frozen-lockfile`.
- **Build Command:** `pnpm build`.
- **Output Directory:** `dist/public`.
- **Node.js:** 22.x.
- O arquivo `vercel.json` já contém essa configuração.

## Variáveis de ambiente

Configure pelo painel da Vercel, em Production, Preview e Development conforme necessário:

```text
DATABASE_URL=                       # obrigatório: MySQL gerenciado
TMDB_API_KEY=                       # opcional: dados extras de filmes/séries
MANUS_API_KEY=                      # usado pelos serviços Manus do projeto
MANUS_API_URL=https://api.manus.ai  # URL padrão, se necessário
MANUS_PROJECT_ID=                   # se o ambiente exigir identificação do projeto
MANUS_JWT_SECRET=                   # se usado pelo ambiente Manus
MANUS_OAUTH_API_URL=                # se usar as rotas OAuth do template
OWNER_OPEN_ID=                      # opcional
MANUS_STORAGE_GATEWAY_MODE=         # opcional, se o storage for usado
```

Nunca coloque valores reais neste README, no GitHub ou em arquivos `.env` versionados.

## Banco e login

O banco não é criado pela Vercel. Aponte `DATABASE_URL` para o mesmo MySQL gerenciado e execute as migrações em um ambiente seguro:

```bash
pnpm install
pnpm db:migrate
```

O login próprio usa as tabelas `usuarios` e `sessoes`. O link web e o APK continuam usando as mesmas credenciais porque consultam o mesmo backend e banco. O APK existente não deve ser usado como Root Directory da Vercel.

## Verificação local antes de publicar

```bash
pnpm install
pnpm check
pnpm test
pnpm build
```

Para testar o servidor tradicional:

```bash
NODE_ENV=production pnpm start
```

## Limitação importante da Vercel

A Vercel pode impor limite de tamanho de requisição e tempo de execução menor que um servidor Docker. O endpoint de conversão MP4 usa FFmpeg instalado no `Dockerfile`; funções serverless da Vercel normalmente não fornecem o binário `ffmpeg` do sistema e podem rejeitar trailers WebM grandes antes de o código executar.

Portanto, nesta preparação:

- login, banco, filmes, séries, placas, divulgação e APIs tRPC ficam estruturados para Vercel;
- o deploy Docker atual continua sendo o ambiente recomendado para narração e conversão MP4;
- para MP4 na Vercel, configure um serviço externo de mídia/FFmpeg ou adapte `server/video.ts` para uma função/worker de mídia compatível;
- não remova `api/[...path].ts`, pois ele é o adaptador que evita `ENOENT` e encaminha `/api/trpc`, `/api/health`, `/api/poster` e `/api/video/mp4`.
