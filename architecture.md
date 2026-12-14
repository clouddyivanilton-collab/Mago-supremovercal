# MAGO SUPREMO — Arquitetura

## Stack

- **Frontend:** React 19 + Vite + Tailwind CSS v4, componentes Radix/shadcn do template, `sonner` para avisos, `lucide-react` para ícones.
- **Backend:** Express + tRPC v11 (superjson), servido no mesmo processo da interface.
- **Banco:** MySQL gerenciado pela Manus via Drizzle ORM (`mysql2` pool com timeout de idle e retry de leitura).
- **Renderização das placas:** Canvas 2D no navegador (mesma rotina para prévia, miniaturas e PNG baixado).

## Estrutura

```
client/
  index.html                 fontes do Google, favicon, metadados
  public/manus-routes.json   rotas da SPA
  src/
    index.css                tema neon (variáveis, botões, cards, abas, inputs)
    pages/Home.tsx           porta de autenticação, home Modelo 3, navegação e menu fixo inferior
    components/
      NeonLogo.tsx           coroa + wordmark neon
      LoginScreen.tsx        formulário com olho e mensagens de erro
      Generator.tsx          controles, prévia, download, salvar, WhatsApp
      PlaquePreview.tsx      canvas responsivo com ResizeObserver
      MovieSearch.tsx        pesquisa de filmes e séries, cinco banners, trailer, criar placa
      MyPlaques.tsx          coleção pessoal (abrir/baixar/excluir)
      AdminPanel.tsx         métricas, usuários, placas de todos
      RevendaPanel.tsx       criação de novas contas de revendedor
      MinhaMarca.tsx         upload e configurações da logomarca persistida
      JogosDoDia.tsx         partidas públicas, três variações e painéis verticais do dia
      Streamings.tsx         artes editáveis de divulgação e Banner do Dia rotativo
      NarratedTrailer.tsx    narração TTS e vídeo vertical 9:16 com cinco cenas
      Modal.tsx              modal acessível (Esc, overlay)
    lib/
      plaque.ts              fontes, cores, fundos, desenho neon, PNG, paleta do pôster
      promotionalArtwork.ts  cinco modelos verticais 9:16 em Canvas e composição do trailer
      artwork.ts              banners neon, painéis editoriais de futebol, imagens temáticas e Banner do Dia em Canvas
      types.ts               tipos compartilhados no cliente
server/
  _core/context.ts           resolve o usuário a partir do cookie de sessão
  _core/trpc.ts              publicProcedure / protectedProcedure / adminProcedure
  _core/index.ts             rotas /api/health, /api/poster (proxy), tRPC, seed do admin
  auth.ts                    scrypt, sessões, cookie, admin inicial
  db.ts                      pool + consultas de usuários, sessões e placas
  filmes.ts                  busca de filmes (Wikipédia pt + Cinemeta + TMDB opcional)
  jogos.ts                   consulta diária da agenda pública de futebol, horário e canal
  series.ts                 busca de séries, temporadas, episódios e trailer
  speech.ts                  TTS narrado e conversão WAV para MP3 no servidor
  routers.ts                 auth, placas, filmes, séries, jogos, divulgação, admin
drizzle/schema.ts            usuarios, placas, sessoes, artesStreaming (+ users do template)
```

## Autenticação

Login próprio (não usa Manus OAuth). `usuarios.senhaHash` guarda `scrypt$salt$hash`. No login o servidor cria um token aleatório de 32 bytes, grava apenas seu SHA-256 em `sessoes` (com expiração de 7 dias) e envia o token no cookie `mago_session` (`httpOnly`, `SameSite=None; Secure` em HTTPS/Preview, `Lax` em localhost). O contexto tRPC resolve `ctx.user` a cada requisição; contas bloqueadas são tratadas como deslogadas. `adminProcedure` exige `tipo = "admin"` e `resellerProcedure` exige `tipo = "revendedor"`; a rota `revendas.criar` sempre grava a nova conta como revendedor. Como web e APK apontam para o mesmo backend publicado, uma conta criada por qualquer painel autorizado pode autenticar nos dois clientes.

`garantirAdminInicial()` roda na inicialização e no primeiro login: se não houver nenhum usuário, cria `admin` / `mago123`. Nunca sobrescreve contas existentes.

## Banco

| Tabela | Colunas |
| --- | --- |
| `usuarios` | id, usuario (único), nome, senhaHash, tipo, bloqueado, logoData, logoAtiva, logoPosicao, logoTamanho, whatsapp, criado, atualizado |
| `placas` | id, usuarioId, texto, fonte, cor, tamanho, fundo, filme, sinopse, poster, criado |
| `sessoes` | id, tokenHash (único), usuarioId, expiraEm, criado |
| `artesStreaming` | id, titulo, subtitulo, tema, ativo, criado — oito artes de divulgação garantidas na primeira consulta |

Migração `drizzle/0001_*.sql` cria as três tabelas. Excluir usuário apaga em cascata lógica suas placas e sessões.

## Filmes

`buscarFilme(termo)` consulta, nesta ordem: TMDB (se `TMDB_API_KEY` existir), Wikipédia pt-BR (resumo + seção "Sinopse/Enredo" + pôster, enriquecido com nota, duração, gêneros e trailer do IMDb via Cinemeta) e, por fim, Cinemeta puro. Resultados ficam em cache de memória por 6 horas. O enriquecimento opcional inclui backdrop, elenco com fotos, avaliações reais quando a fonte fornecer e títulos relacionados; quando faltam dados, o Canvas usa fallbacks sem inventar conteúdo. Pôsteres passam por `/api/poster?u=...`, um proxy com lista branca de domínios (`upload.wikimedia.org`, `images.metahub.space`, `image.tmdb.org`) que devolve CORS aberto e cache de 1 dia — isso mantém o canvas livre de contaminação ao gerar a placa e as artes. Os dados de Cinemeta/IMDb passam por `server/localizacao.ts`: o título exibido e a sinopse são normalizados para pt-BR com cache de 24 horas e fallback não bloqueante, enquanto `tituloOriginal` preserva o nome estrangeiro apenas como referência.

## Renderização das placas

`lib/plaque.ts` desenha em coordenadas base 1600×900 e escala para o tamanho real. O neon é feito com múltiplas passadas de `shadowBlur` (multiplicado pela escala do canvas para o brilho ficar igual na prévia e no PNG), preenchimento colorido e núcleo claro. Fundos: preto, gradiente roxo, parede de tijolos procedural e transparente. O texto é ajustado automaticamente à largura/altura (até 6 linhas). A placa de filme acrescenta um painel com pôster e sinopse quebrada em linhas, gerando uma única imagem. O módulo expõe `obterLogoMarca`: logo do revendedor ativa quando disponível, ou `/assets/branding/mago-supremo.png` quando nenhuma foi enviada; uma logo existente desligada permanece sem marca.

`lib/promotionalArtwork.ts` desenha cinco modelos verticais base 1080×1920 com linguagem cinematográfica de plataforma de streaming: fundo/backdrop em tela cheia, máscaras pretas graduais, título editorial grande, metadados, sinopse, elenco, avaliações e recomendações. A estética é inspirada em banners de streaming, sem reproduzir a marca Netflix. Os resultados TMDB incluem até cinco backdrops oficiais em `FilmeResultado.cenas`; fallbacks Cinemeta usam o backdrop disponível. O renderer carrega essas imagens e alterna uma por modelo/cena como fundo do vídeo, mantendo poster, título, elenco, sinopse, marca e WhatsApp. `NarratedTrailer.tsx` também incorpora o trailer oficial do próprio conteúdo quando `FilmeResultado.trailer` fornece um ID do YouTube, e usa o mesmo renderer em sequência para a narração em português. O `MediaRecorder` gera um WebM vertical para prévia; ao solicitar o download, `server/video.ts` recebe o WebM, executa FFmpeg e devolve um MP4 narrado real com vídeo H.264/AAC e `faststart` pela rota protegida `filmes.converterVideoMp4`. O arquivo oficial do YouTube não é baixado nem redistribuído: o link permanece incorporado e é incluído no compartilhamento. O roteiro termina com o CTA "Assista a esse e muitos outros conteúdos em nosso app. Assine já!". Como esses módulos recebem `FilmeResultado` já normalizado pelo backend, títulos, sinopses, placas, banners e texto narrado mantêm o português brasileiro de ponta a ponta.
O download usa agora `POST /api/video/mp4`, rota autenticada que recebe o WebM como `application/octet-stream` e responde o MP4 binário diretamente, sem expandir o vídeo em base64 dentro de um JSON grande. Isso evita que gateways retornem uma página HTML de erro que o cliente tentaria interpretar como JSON. Quando `navigator.share` aceita arquivos, o MP4 é enviado ao compartilhamento nativo para o usuário escolher Arquivos/Downloads; se o WebView rejeitar o arquivo ou não oferecer `canShare`, o fluxo retorna automaticamente ao download por Blob. O endpoint aceita trailers WebM verticais de até 60 MB, valida os dados e gera MP4 H.264/AAC com `yuv420p` e `faststart`. A mutação tRPC base64 antiga permanece como compatibilidade de servidor, mas não é mais usada pelo botão de download.

`server/speech.ts` respeita o limite de 500 caracteres do provedor de voz: roteiros de até 5.000 caracteres são divididos em blocos sem cortar palavras, sintetizados separadamente e unidos pelo FFmpeg em um único MP3 antes da montagem do vídeo.

## Testes

`server/auth.test.ts` cobre hash/verificação de senha e atributos do cookie de sessão. Os fluxos HTTP (login, erro de senha, bloqueio, criação de usuário, salvar/listar placas, busca de filme) foram verificados com requisições reais ao servidor.
