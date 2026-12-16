# 👑 Arena dos Jogos — versão site público

Plataforma gratuita de jogos online valendo **pontos** (sem dinheiro, sem carteira,
sem apostas): **jogo da velha, damas, dominó, xadrez, ludo, bingo** e as novas
categorias **CARTAS** e **SINUCA** (Fase 1), com salas online, pareamento rápido,
ranking, histórico e **link de convite de verdade** — quem abre o link cai direto
na partida.

## Como funciona

- **Tecnologia:** Node.js puro (zero dependências para instalar) + banco SQLite
  embutido no próprio Node. Foi escolhido assim para ser barato e simples de
  hospedar: um único processo serve o site e a API.
- **Perfis:** a pessoa escolhe um nome de jogador (sem senha). O navegador guarda
  um token de acesso; trocar de aparelho = perfil novo.
- **Salas:** ligas Bronze (30 pts), Prata (50), Ouro (100), Diamante (200) e
  VIP (500). Vitória rende os pontos da liga, empate 10, participação 5.
- **Convite:** cada sala tem um código de 6 caracteres e um link
  `https://SEU-SITE/sala/CODIGO`. Quem abre o link só escolhe o nome e entra
  direto na partida. Sala aguardando expira em 15 minutos; sala cheia ou
  expirada mostra mensagem clara.
- **Validação no servidor:** todos os movimentos são conferidos no backend
  (jogada ilegal e jogar fora da vez são recusados). A mão de dominó do
  adversário (revelada só no fim da rodada, para conferir os pontos) e a
  cartela de bingo dele não são enviadas ao seu aparelho durante o jogo.
- **Sincronização:** o site consulta o servidor a cada ~1,2 segundo (polling).
  É simples e funciona bem para jogos de turno; não é tempo real instantâneo
  como WebSocket.
- **Abandono:** se o adversário ficar 90 segundos sem sinal, o outro pode
  reivindicar a vitória pelo botão "Adversário sumiu".
- **Empate joga de novo:** se a rodada empatar (jogo da velha, xadrez por
  afogamento, dominó trancado empatado, bingo sem vencedor etc.), ninguém sai
  da partida: os 10 pontos do empate e o histórico da rodada são registrados
  uma única vez e uma nova rodada começa automaticamente em ~4 segundos (ou
  na hora, pelo botão "Jogar de novo agora"), na mesma sala, com os mesmos
  jogadores, jogo e liga. A tela mostra a rodada atual e o placar da sessão;
  quem começa alterna a cada rodada (no xadrez, as brancas sempre começam).
  Sair/desistir entre rodadas encerra a sessão sem pontos extras. Vale também
  contra o computador.
- **Revanche ao fim de qualquer partida:** vitória ou derrota também não
  expulsam ninguém da sala. A tela de resultado tem o botão **"▶ Jogar
  novamente"**, que continua na mesma sessão (mesmos jogadores, jogo e liga,
  tabuleiro limpo, placar da sessão mantido). No online, os dois precisam
  aceitar: quem aperta primeiro vê "Aguardando o adversário aceitar a
  revanche..." com contagem de **60 segundos** (no bingo e no ludo, quem
  decide é o anfitrião e os demais pedem revanche e aguardam); se o outro sair ou o prazo
  acabar, a sessão encerra com mensagem clara e opções de procurar outro
  adversário ou voltar ao menu — ninguém fica preso na sala. Contra o
  computador, ele já aceita e a nova rodada começa na hora. Pontos e
  histórico são registrados uma única vez por rodada.

### Regras (resumo honesto)

- **Damas:** captura obrigatória e em cadeia, dama voadora, pedra captura
  também para trás. Sem a "lei da maioria" (regra simplificada).
- **Dominó clássico com até 4 jogadores:** mesa verde de feltro com
  pedras brancas grandes de pontinhos, cadeia em cobra que dobra nas
  pontas (carroças em pé atravessadas), suas pedras grandes embaixo,
  parceiro/quem está de frente virado no topo e adversários virados nas
  laterais (só a quantidade de cada um), placar da sessão no canto e
  monte ao lado. O anfitrião cria a sala, convida pelo link/código (ou o
  pessoal entra pelas salas abertas/jogo rápido), espera na sala de
  espera e começa com pelo menos 2 jogadores, escolhendo o modo:
  **individual** (2 a 4, cada um por si) ou **em dupla 2x2** (jogadores
  1 + 3 contra 2 + 4, parceiros um de frente para o outro, turnos
  alternando entre as duplas; com menos de 4, o computador completa a
  mesa se o anfitrião marcar a opção). Toque numa pedra jogável (as que
  não encaixam ficam esmaecidas na sua vez) e depois no **＋** da ponta
  onde ela entra. Mão de 7 pedras para cada um (monte: 14 com 2
  jogadores, 7 com 3 e 0 com 4), compra do monte quando nada encaixa,
  passa a vez quando o monte acaba. Individual: vence quem bater
  primeiro ou, na mesa trancada, quem tem menos pontos na mão. Em
  dupla: a dupla vence quando um parceiro bate, ou na tranca somando os
  pontos das pedras dos dois parceiros contra a outra dupla; placar por
  dupla e revanche na mesma sala com as mesmas duplas (quem decide é o
  anfitrião). No fim da rodada as pedras que sobraram são reveladas com
  a contagem; pontos uma única vez por rodada e histórico para todos.
  Contra o computador sozinho continua existindo (você + computador).
- **Xadrez:** regras completas (roque, en passant, promoção, xeque-mate,
  afogamento).
- **Ludo clássico com até 4 jogadores:** tabuleiro quadrado no modelo
  clássico — bases nos cantos (vermelho, verde, amarelo e azul, cada uma
  com estrela e as 4 vagas dos peões), pista em cruz com casas coloridas
  de saída, setas de entrada, casas seguras (★), corredor final de cada
  cor e centro dividido em 4 triângulos coloridos; peões em formato de
  pino e dado branco grande com pontinhos. O anfitrião cria a sala,
  convida pelo link/código (ou o pessoal entra pelas salas abertas, que
  mostram quantos já estão dentro, ex.: 3/4, ou pelo jogo rápido) e
  aperta **"Começar o ludo"** com pelo menos 2 jogadores; na sala de
  espera aparece a cor de cada um. Se forem menos de 4, o anfitrião pode
  marcar **"Completar a mesa até 4 com o computador"**. Jogar sozinho no
  lobby monta a mesa com você + 3 computadores. Regras: sair da base
  com **1 ou 6** (só o 6 dá turno extra; tirar 1 não dá), dado rolado
  no servidor, peões grandes em formato de pino, com brilho, sombra e
  número visível; os que podem andar pulsam com destaque dourado, são
  tocáveis e andam casa por casa em animação. Captura volta todos os
  adversários da casa para a base (casa ★ é segura), corredor final da
  própria cor e centro só com número exato; turno extra ao tirar 6,
  capturar ou levar um peão ao centro; três 6 seguidos perde a vez. Vence quem levar os 4 peões ao
  centro; a tela mostra de quem é a vez, o placar (peões no centro) e a
  ordem de chegada. **O dado de quem rolou aparece para todos na sala**
  (dado grande com pontinhos e número, nome e cor de quem tirou, ex.:
  "🎲 Maria (verde) tirou 4"), destacado por alguns segundos e fixo até
  a próxima rolagem, com o histórico das últimas 5 rolagens; vale também
  para turno extra e para o computador, que joga uma ação por vez
  (rola, espera um pouco e só então move) para dar tempo de ver. No fim, **"Jogar novamente" continua na mesma
  sala** com os mesmos jogadores (quem decide é o anfitrião, como no
  bingo), pontos uma única vez por partida e histórico para todos.
  Quem sair no meio sai da sala e o jogo continua; se o anfitrião sair,
  o próximo jogador assume.
- **Bingo com vários jogadores:** sala para **até 10 jogadores** (ludo até 4;
  os demais jogos continuam de 2). O anfitrião cria a sala, convida pelo link/código
  (ou o pessoal entra pelas salas abertas, que mostram quantos já estão
  dentro, ex.: 3/10, ou pelo jogo rápido) e aperta **"Começar o bingo"**
  com pelo menos 2 jogadores; contra o computador dá para jogar sozinho.
  Cada jogador tem sua cartela 5×5, sem cartelas repetidas na mesma sala.
  **A bolinha sorteia sozinha** no servidor a cada 2 segundos — ninguém
  precisa apertar botão; a tela mostra a bola atual grande, as últimas
  bolas e o globo com todas as que já saíram. O anfitrião pode pausar,
  continuar e mudar a velocidade (devagar 3s / normal 2s / rápido 1,2s,
  ainda dando tempo de marcar na mão). Marcação
  automática ou na mão (botão na tela). Vence quem gritar BINGO primeiro
  com linha/coluna/diagonal (ou cartela cheia); grito falso é recusado e
  bloqueia novo grito por 8 segundos; se dois fecharem na mesma bola, é
  empate. A cartela vencedora é mostrada para todos. No fim, **"Jogar
  novamente" continua na mesma sala**: quem decide é o anfitrião (os
  demais pedem revanche e aguardam), com cartelas novas e placar da
  sessão. Quem sair no meio sai da sala e o jogo continua; se o
  anfitrião sair, o próximo jogador assume.
- **Categorias CARTAS e SINUCA (Fase 1):** a tela inicial tem cards grandes
  **CARTAS** e **SINUCA**. Cada categoria abre sua própria tela com todos os
  jogos em cards (nome, descrição e botão JOGAR). Jogáveis de verdade nesta
  fase: **Truco Paulista, Pife, Blackjack (21), Paciência Klondike** e
  **Sinuca Bola 8**. Os demais aparecem como **"Em breve"** (sem fingir que
  funcionam): Truco Mineiro, Truco Gaudério, Poker Texas Hold'em, Poker
  Omaha, Poker 5 Card Draw, Buraco Aberto/Fechado/STBL, Cacheta, Canastra,
  Sueca, Copas, Escopa, Paciência Spider, FreeCell, Sinuca Bola 9, Sinuca
  Brasileira, Snooker, Mata-mata, Desafio individual e Sinuca em duplas.
  A arquitetura é modular (`lib/cards-pool.js`): novos jogos entram como um
  motor novo + card no catálogo, sem reconstruir a plataforma. Mãos de cartas
  são escondidas no servidor (só a sua mão e a quantidade dos outros).
- **Truco Paulista:** dupla 2x2 (parceiros de frente, 1+3 contra 2+4), salas
  com convite, salas abertas, jogo rápido e computador completando a mesa
  (contra o computador: você + parceiro bot contra 2 bots). Baralho de 40
  cartas, 3 por jogador, vira define as manilhas (paus > copas > espadas >
  ouros), vazas com canga, pedir truco/seis/nove/doze com aceitar, correr ou
  aumentar (quem responde é o próximo adversário), placar até 12 e revanche
  na mesma sala (anfitrião decide). Simplificação documentada: na **mão de
  onze** (uma ou as duas duplas com 11) a mão vale 3 e não pode pedir truco.
  Quem sair no meio é substituído pelo computador.
- **Blackjack (21):** contra a banca (computador). Aposta em **fichas de
  pontos da sessão** (saldo inicial 500; apostas de 10/25/50/100; sem
  dinheiro e sem carteira), pedir/parar/dobrar, banca para em todo 17,
  blackjack natural paga 3:2 nas fichas, saldo mantido na revanche (se zerar,
  volta a 500). A carta fechada da banca só é revelada no fim da mão.
- **Pife:** 2 a 4 jogadores (salas/convite/completar com computador), 9
  cartas, comprar do monte ou do descarte e descartar. Bate quem descartar e
  ficar com 9 cartas em **3 jogos**: trinca (mesmo valor, naipes diferentes)
  ou sequência do mesmo naipe (Ás vale A-2-3 ou Q-K-A). Sem coringa. Batida
  inválida é recusada pelo servidor; no fim as mãos são reveladas. Quem sair
  é substituído pelo computador.
- **Paciência Klondike:** solo, comprar 1 carta do monte (recicla o descarte),
  tableau alternando cores em ordem decrescente, fundações por naipe do Ás ao
  Rei, só Rei em coluna vazia, desfazer, novo jogo, contador de movimentos e
  tempo. Vitória registrada nos pontos/histórico.
- **Sinuca Bola 8:** mesa completa com caçapas, bolas numeradas (lisas e
  listadas), taco com direção (arrastar/tocar na mesa) e força (controle
  deslizante), **física determinística no servidor** (colisão entre bolas,
  tabelas e atrito) — os dois aparelhos animam os mesmos quadros da tacada,
  então veem o mesmo resultado. Online 1x1 com convite e contra o computador
  (mira simples). Regras simplificadas documentadas na tela: mesa aberta até
  a 1ª bola encaçapada definir lisas/listadas; encaçapar do seu grupo
  continua a vez; falta (branca cair, não acertar nenhuma bola ou acertar
  primeiro bola do adversário/8 antes da hora) passa a vez e dá **bola na
  mão** ao adversário (coloca a branca onde quiser); bola 8 só por último
  (antes da hora ou junto com a branca perde; na saída, a 8 volta para a
  mesa); sem anunciar caçapa. Revanche na mesma sala.
- Todos os jogos também têm modo **contra o computador** (nível simples).

## Testar no seu computador

Precisa do [Node.js 22 ou mais novo](https://nodejs.org) instalado.

```bash
cd arena-dos-jogos-publica
npm start
```

Abra `http://localhost:3000`, crie seu perfil, crie uma sala e abra o link de
convite numa janela anônima (ou outro navegador) para simular o convidado.

Para rodar os testes automáticos (jogos clássicos + Fase 1 CARTAS/SINUCA):

```bash
npm test
```

## Publicar na internet (passo a passo para leigo)

Você precisa de uma conta numa hospedagem que rode Node.js. Opções conhecidas
(preços e planos gratuitos mudam com frequência — confira na hora de assinar;
não há garantia de gratuidade permanente):

| Opção | Ideia de custo | Observação |
|---|---|---|
| Render | plano gratuito limitado ou ~US$ 7/mês | Fácil: conecta no GitHub e publica sozinho. No plano gratuito o site "dorme" sem uso e demora a acordar. |
| Railway | crédito inicial / ~US$ 5/mês | Fácil também; cobra por uso. |
| Fly.io | poucos dólares/mês | Um pouco mais técnico. |
| VPS (ex.: Hetzner, Contabo) | ~US$ 4–6/mês | Você administra o servidor; mais trabalho, mais controle. |

### Caminho recomendado (Render, sem programar)

1. Crie uma conta gratuita no [GitHub](https://github.com) e um repositório
   novo chamado `arena-dos-jogos`.
2. Envie **todos os arquivos desta pasta** para o repositório (pelo botão
   "uploading an existing file" do GitHub, arrastando os arquivos e pastas).
3. Crie uma conta no [Render](https://render.com) e clique em
   **New → Web Service**, conectando o repositório que você criou.
4. Configure:
   - **Runtime:** Node
   - **Build Command:** *(deixe vazio — não há nada para instalar)*
   - **Start Command:** `npm start`
   - **Instance type:** o plano que couber no seu bolso.
5. Clique em **Create Web Service** e aguarde. O Render mostra um endereço
   tipo `https://arena-dos-jogos.onrender.com` — **esse é o link público da
   sua Arena**. O convite de sala fica
   `https://arena-dos-jogos.onrender.com/sala/CODIGO`.
6. **Importante — não perder os dados:** por padrão o banco `arena.db` fica no
   disco temporário e pode ser apagado a cada atualização/reinício. Para
   guardar perfis e pontos de verdade, adicione um **Persistent Disk** no
   Render (plano pago) montado em `/data` e crie a variável de ambiente
   `DB_PATH=/data/arena.db`. Sem isso, o site funciona, mas os perfis podem
   resetar de tempos em tempos. Quando isso acontece, o app reconhece o token
   inválido e **restaura o perfil automaticamente com o mesmo nome** ao apertar
   para jogar (pontos/histórico antigos se perdem no reset; só o disco
   persistente evita isso).

### Variáveis de ambiente

| Variável | Para quê | Padrão |
|---|---|---|
| `PORT` | Porta do servidor (a hospedagem define sozinha) | `3000` |
| `DB_PATH` | Onde fica o banco SQLite | `./arena.db` |
| `REMATCH_ACCEPT_MS` | Prazo (ms) p/ os dois aceitarem a revanche | `60000` |
| `BINGO_DRAW_MS` | Intervalo (ms) do sorteio automático do bingo | `2000` |
| `LUDO_BOT_STEP_MS` | Pausa (ms) entre ações do computador no ludo (p/ ver o dado) | `1400` |

### Domínio próprio (opcional)

Compre um domínio (ex.: no Registro.br, ~R$ 40/ano) e, no painel da
hospedagem, adicione o domínio personalizado. A hospedagem mostra um registro
**CNAME** para você colar no painel do domínio. Depois disso o convite vira
`https://seu-dominio.com.br/sala/CODIGO`.

## Estrutura dos arquivos

```
arena-dos-jogos-publica/
├── server.js          # servidor web + API + banco SQLite
├── lib/engine.js      # regras dos jogos clássicos (validação no servidor)
├── lib/cards-pool.js  # Fase 1: truco, blackjack, pife, klondike, sinuca bola 8
├── public/
│   ├── index.html     # página do site
│   ├── style.css      # visual preto / verde neon / dourado
│   └── app.js         # telas e tabuleiros
├── test/smoke.js      # testes automáticos (npm test)
├── package.json
└── README.md          # este guia
```

## Limitações honestas

- **Ainda não está publicado:** este pacote está pronto, mas só vira site de
  verdade depois que você criar a conta na hospedagem e seguir os passos
  acima (posso te acompanhar nisso).
- Sem senha nos perfis: quem tiver acesso ao navegador da pessoa entra no
  perfil dela. Para um produto maior, o próximo passo é login de verdade.
- SQLite atende bem um servidor único e centenas de jogadores; para milhares
  simultâneos, migrar para Postgres e WebSockets.
- O computador joga num nível simples (bom para treinar, fácil de vencer).
- Jogo gratuito valendo pontos: não há dinheiro, depósitos, saques, prêmios
  em dinheiro nem comissão — e não deve ser usado para apostas.
