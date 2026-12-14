# MAGO SUPREMO — Requisitos

Aplicativo web de placas luminosas neon, com login próprio, coleção de placas, pesquisa de filmes e painel administrativo. Todos os dados ficam em banco de dados em nuvem (MySQL gerenciado); nada é gravado em `localStorage`.

## Identidade visual

- Fundo azul quase preto `#020A1A`, cards azul escuro `#0A1E3C` e brilho ambiente azul.
- Textos principais brancos, textos secundários em cinza claro `#B0C4DE`, bordas em azul/ciano neon.
- Logo "MAGO SUPREMO" com coroa em ciano neon `#00E5FF` no topo de todas as telas.
- Botões alternam ciano neon `#00E5FF` com texto preto e azul neon `#0057FF` com texto branco; não usar roxo, amarelo, vermelho ou verde na interface.
- Layout responsivo: funciona em celular (uma coluna, abas roláveis) e computador (duas colunas no gerador).

## 1. Login

- Campos Usuário e Senha, com botão de olho para mostrar/ocultar a senha.
- Botão grande ciano "ENTRAR".
- Credenciais erradas exibem "Usuário ou senha incorretos".
- Conta bloqueada exibe "Usuário bloqueado, fale com o admin".
- Nenhuma tela interna é acessível sem sessão válida; as APIs também rejeitam chamadas sem sessão.
- Sessão persistida por cookie `mago_session` (7 dias), token aleatório guardado com hash no banco.

## 2. Gerador de placas (tela principal)

- Cabeçalho "Olá, [nome do usuário]" e botão SAIR.
- Campo de texto da placa (até 300 caracteres, Enter cria nova linha).
- 8 fontes neon, 8 opções de cores em variações azul/ciano/branco, 4 tamanhos de letra e 4 fundos (preto, azul escuro, parede de tijolos, transparente).
- Prévia em tempo real com efeito neon brilhando.
- Botão "BAIXAR IMAGEM": PNG em alta qualidade (3200 × 1800).
- Botão "SALVAR MINHA PLACA": grava texto e estilo no banco.
- Seção "MINHAS PLACAS SALVAS": abrir (carrega no gerador), baixar em PNG e excluir (com confirmação).

## 3. Aba FILMES

- Campo "Digite o nome do filme"; pesquisa em APIs públicas na hora.
- Exibe pôster, título em ciano neon, sinopse em português, ano, duração, nota IMDb e gêneros.
- Botão "ASSISTIR TRAILER" abre o trailer oficial do YouTube dentro do app (modal).
- Botão "CRIAR PLACA DESSE FILME" envia o título ao gerador, já com neon combinando com o pôster.
- Com o filme carregado, o gerador mostra a sinopse abaixo da placa e oferece "BAIXAR PLACA + SINOPSE" (imagem única) e "COMPARTILHAR" no WhatsApp com sinopse e link do trailer.
- Se nada for encontrado: "Filme não encontrado, tente outro nome".
- Alternativas encontradas aparecem como miniaturas clicáveis.
- O resultado usa card de cartaz azul: pôster grande no topo, título ciano neon, linha de ano/duração ou temporadas/episódios/gêneros, nota IMDb, elenco, sinopse completa e ações de banner, trailer narrado, download e WhatsApp.
- A logomarca do revendedor não aparece no card de detalhes; ela é aplicada somente nos arquivos de banner/trailer gerados.
- A ação de banner gera cinco artes verticais 9:16 com linguagem cinematográfica de plataforma de streaming, inspirada em pôsteres editoriais: imagem/backdrop em tela cheia, degradês escuros para leitura, título grande, metadados, sinopse, elenco, avaliações e recomendações. A referência é apenas estética e estrutural, sem copiar a marca Netflix ou seus elementos proprietários. Todas preservam fundo azul escuro, detalhes ciano, logo do MAGO SUPREMO/revendedor e WhatsApp quando configurados.
- Os cinco modelos também alimentam o trailer narrado vertical, com cortes sequenciais, locução em português baseada na sinopse completa, encerramento promocional e controles de play, pausa, download de áudio, download de vídeo e WhatsApp.

## 6. Trailer narrado

- O resultado de filme ou série oferece geração automática de narração em português lendo a sinopse completa, com abertura cinematográfica, desenvolvimento da história e encerramento claro.
- A narração é acompanhada pelo trailer oficial do próprio filme ou série quando a fonte fornecer um vídeo, exibido dentro do app, e o vídeo promocional narrado usa imagens oficiais de cenas/backdrops do próprio conteúdo quando fornecidas pelo catálogo; o usuário pode reproduzir, pausar, baixar o áudio e baixar o vídeo narrado em MP4, além de compartilhar no WhatsApp com o link do trailer oficial.
- O download do vídeo narrado usa o Blob WebM gerado, com cenas visuais oficiais alternadas, e uma conversão real no servidor para MP4 (H.264/AAC, compatível com celulares e computadores), evitando apenas renomear a extensão ou depender de URL temporária do navegador. O trailer oficial permanece incorporado diretamente da fonte, pois o catálogo fornece uma referência do YouTube e não um arquivo MP4 para redistribuição. A locução usa voz de trailer cinematográfica, emocional e intensa, com pausas naturais e encerra dizendo: "Assista a esse e muitos outros conteúdos em nosso app. Assine já!".
- O download MP4 decodifica diretamente a resposta do servidor, sem tentar buscar novamente um `data URL`; em Android/WebView, quando o navegador oferecer suporte, o arquivo é encaminhado ao compartilhamento do sistema para salvar em Arquivos/Downloads, e em navegadores comuns usa link de download temporário.

## 7. Jogos do dia

- A aba Jogos do dia consulta uma fonte pública por data no fuso de Brasília sempre que aberta e atualiza os eventos do dia.
- Cada partida oferece três variações de banner, com edição de título/subtítulo, download e compartilhamento.
- A aba também gera três painéis verticais diários no estilo editorial de referência: jogador em destaque no fundo, data e dia no topo, até cinco partidas empilhadas com campeonato, horário, escudos dos times, canal e faixa "TODOS OS JOGOS AO VIVO". Os dados dos jogos permanecem reais e a logomarca/WhatsApp do revendedor são aplicados quando configurados.
- Os banners seguem o padrão Mago Gerador atualizado: fundo azul escuro, texto principal ciano neon com brilho, texto secundário branco, borda azul luminosa, horário e canal sempre visíveis, campeonato e logomarca no canto inferior direito.
- As três variações usam capas esportivas com jogadores famosos e mudam principalmente a composição/filtro, mantendo horário e canal em todas.

## 8. Streamings e marca do revendedor

- A aba Streamings carrega seis artes prontas sem a expressão proibida solicitada, persistidas na tabela `artesStreaming`.
- A aba Divulgação também exibe um "Banner do dia": uma arte promocional própria, inspirada em anúncios editoriais de streaming sem copiar referências, com variação de mensagem/composição calculada pela data de Brasília, atualização automática na virada do dia e download/compartilhamento. O ciclo diário não usa localStorage.
- As artes de Divulgação usam imagens de fundo relacionadas ao tema — cinema, séries, futebol, família, TV e entretenimento — com gradiente/máscara escura suficiente para manter título, subtítulo, preço, WhatsApp e logomarca legíveis no Preview e no PNG baixado.
- Os textos das artes são editáveis e cada arte pode ser baixada ou compartilhada.
- O perfil do revendedor permite enviar uma logomarca para o banco em nuvem e configurar posição, tamanho e ativação.
- No Meu Perfil há um botão destacado "ADICIONAR MINHA LOGOMARCA" e um botão "SALVAR MINHA LOGOMARCA" para que o próprio revendedor escolha a imagem e confirme o armazenamento em nuvem.
- A tela inicial autenticada também exibe o acesso direto "CONFIGURAR MINHA LOGOMARCA"; a configuração fica acessível sem depender do tipo de conta ou de encontrar um submenu.
- Quando ativa, a marca é aplicada às placas neon, cartazes/trailers, banners de jogos e artes de streaming.
- A resolução de marca é centralizada: uma logo do revendedor salva e ativa tem prioridade; quando nenhuma logo foi enviada, todas as artes usam automaticamente a logo oficial raster do MAGO SUPREMO. Se uma logo existente for desligada explicitamente, o desligamento é respeitado.
- Banners de filmes e séries podem ser baixados no mesmo padrão neon, com pôster pequeno à esquerda, WhatsApp do revendedor abaixo do título e logomarca automática.

## 9. Atualização de catálogo e navegação

- A tela inicial autenticada segue o Modelo 3 mobile: logomarca centralizada com slogan, seção "DESTAQUES" com cards de Filmes, Séries e Futebol, três CTAs de geração e menu inferior com Início, Explorar, Favoritos e Perfil. Os cards usam dados visuais de destaque e encaminham aos fluxos reais existentes; nenhuma aba ou função anterior é removida.
- Após o login, o menu inferior permanece fixo e visível, com Placas Neon, Filmes, Séries, Jogos do Dia, Divulgação, Meu Perfil e Painel Admin quando aplicável.
- A aba Séries pesquisa automaticamente título, pôster, sinopse, ano, nota, temporadas, episódios e trailer, oferecendo placa e trailer narrado com os mesmos controles de filmes.
- Quando uma fonte de fallback retornar conteúdo em outro idioma, o backend normaliza título/nome e sinopse para português brasileiro antes de devolver a resposta. A normalização tem cache, preserva `tituloOriginal` para referência e nunca bloqueia a pesquisa se o serviço de tradução estiver indisponível.
- A aba Divulgação mantém oito artes editáveis persistidas no banco, sem a expressão proibida, com uso, download e compartilhamento.
- O perfil do revendedor também guarda seu WhatsApp para uso nas divulgações.
- Jogos exibem horário, campeonato e canal público quando a fonte fornecer essa informação; quando o canal não estiver disponível, isso é sinalizado claramente.

## 4. Painel Admin (visível apenas para admin)

- Total de usuários e total de placas criadas.
- Lista de usuários com usuário, tipo, status (ativo/bloqueado) e data de criação.
- Criar usuário (usuário, nome opcional, senha, tipo Admin ou Cliente).
- Bloquear/desbloquear, editar senha e excluir (exclusão remove também as placas do usuário).
- Pesquisa rápida de usuários.
- Lista de placas salvas de todos os usuários, com filtro e download.
- Admin não pode bloquear/excluir a própria conta.

## 4.1 Painel de Revendas

- Usuários do tipo `revendedor` têm uma aba própria para criar novas contas do tipo `revendedor`.
- O formulário aceita usuário, nome, senha e WhatsApp opcional; a senha é armazenada somente como hash scrypt no banco em nuvem.
- Revendedores não podem criar administradores, acessar o painel admin, bloquear usuários ou alterar contas de terceiros.
- A conta criada fica disponível imediatamente para login no link público e no APK, que usam a mesma API, sessão e banco em nuvem.

## 5. Dados

- Tabelas `usuarios`, `placas`, `sessoes` e `artesStreaming` no banco MySQL gerenciado.
- Senhas com hash scrypt + salt.
- Admin padrão criado apenas quando o banco está sem usuários: usuário `admin`, senha `mago123`.
