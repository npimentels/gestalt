# Análise técnica e visual — App "Devocional" (Meu Devocional)

> Diagnóstico do estado atual do projeto, produzido para apoiar a reformulação de identidade visual, UI e UX.
> Nenhum arquivo do aplicativo foi alterado para produzir este documento.
>
> - **Repositório:** `npimentels/gestalt`, branch `ccr-bc087840-qgubp3`, último commit `058a73e`.
> - **Pasta do app:** `devocional/`. A raiz do repositório tem um site estático antigo sobre Gestalt (`index.html`, `style.css`, `img/`…), que **não faz parte do app**.
> - **Versão atual:** 1.0.2 (Android `versionCode 3`).
> - **Nome:** o app se chama **"Devocional"** no código e no Android (`appName`, `<title>`, texto do menu). "Meu Devocional" não aparece no código.
> - **Data da análise:** 02/12/2026.

---

## Resumo rápido (leia primeiro)

- App **mobile-first, 100% offline**, de uso pessoal, para ler **um devocional por dia**. Não tem login, backend nem rede.
- **Sem framework de UI.** É TypeScript puro que gera HTML por template strings, um único CSS com variáveis e Capacitor para empacotar no Android.
- **4 telas/superfícies:**
  - **Hoje** (home)
  - **Leitura**
  - **Histórico**
  - **Menu lateral** (tema, backup, sobre)
  - Mais componentes de feedback: balão, toast e diálogo.
- **Não existem** (por decisão de produto: "só leitura, minimalista; na dúvida, faça menos"):
  - biblioteca;
  - navegação por categorias;
  - tela de favoritos;
  - planos de leitura;
  - tela de configurações dedicada;
  - onboarding;
  - imagens ou capas.
- **Já existe** um sistema de tokens em variáveis CSS, com tema claro e escuro (`devocional/src/styles/main.css`, linhas 5–74). Ele ainda não cobre espaçamentos, escala tipográfica nem todos os raios e sombras.
- **Conteúdo atual:**
  - **2 devocionais**, ambos do público adulto: 10/09 e 01/12.
  - Os públicos **jovem** e **mulher** estão vazios.

---

## 1. Tecnologias e arquitetura

### 1.1 Linguagens

| Linguagem | Onde |
|---|---|
| TypeScript (modo `strict`) | Todo o app: `devocional/src/**/*.ts` e testes em `devocional/tests/*.ts` |
| CSS puro (sem pré-processador, sem Tailwind) | `devocional/src/styles/main.css` (1.126 linhas) |
| HTML | `devocional/index.html` (casca mínima). Todo o resto é gerado por template strings em TS |
| JavaScript ESM (`.mjs`) | Importador de conteúdo: `devocional/scripts/parser.mjs` e `devocional/scripts/importar.mjs` |
| Java / Gradle / XML | Projeto Android **gerado pelo Capacitor** em `devocional/android/`. Não há código nativo próprio |

### 1.2 Frameworks e bibliotecas (versões instaladas)

| Pacote | Versão | Papel |
|---|---|---|
| `vite` | 8.4.0 | Dev server e bundler (`npm run dev`, `npm run build`) |
| `typescript` | 7.0.2 | Checagem de tipos (`tsc --noEmit` no build) |
| `vitest` | 5.1.2 | Testes unitários (40 testes, 5 arquivos, todos passando) |
| `@capacitor/core` / `@capacitor/android` / `@capacitor/cli` | 9.0.0 | Empacotamento nativo Android |
| `@capacitor/app` | 9.0.2 | Botão "voltar" do Android e evento `resume` |
| `@capacitor/preferences` | 9.0.2 | Persistência chave-valor (no navegador, cai para `localStorage`) |
| `@capacitor/filesystem` | 9.0.0 | Gravar o arquivo de backup no cache |
| `@capacitor/share` | 9.0.2 | Folha de compartilhamento do sistema (exportar backup) |
| `@capacitor/status-bar` | 9.0.2 | Cor dos ícones da barra de status conforme o tema |
| `@capacitor/splash-screen` | 9.0.2 | Controle da splash (escondida manualmente após o 1º render) |
| `@fontsource/lora` | 5.3.0 | Fonte Lora embutida localmente (subset latin: 400, 400 itálico, 600) |

**Não há:** framework de UI (React, Vue, Svelte, Lit), biblioteca de ícones, de componentes, de estado ou de roteamento, CSS-in-JS nem Tailwind.

### 1.3 Plataforma Android

| Item | Valor | Arquivo |
|---|---|---|
| `applicationId` | `app.pessoal.devocional` | `devocional/android/app/build.gradle` |
| `appName` | `Devocional` | `devocional/capacitor.config.ts` |
| `minSdkVersion` | 26 (Android 8.0) | `devocional/android/variables.gradle` |
| `compileSdkVersion` / `targetSdkVersion` | 37 | idem |
| Android Gradle Plugin / Gradle | 9.4.1 / 9.8.2 | `android/build.gradle`, `android/gradle/wrapper/gradle-wrapper.properties` |
| Versão | `versionCode 3`, `versionName "1.0.2"` | `android/app/build.gradle` |
| Insets (edge-to-edge) | `SystemBars.insetsHandling: 'css'`: o Capacitor injeta `--safe-area-inset-*` | `devocional/capacitor.config.ts` |
| Ambiente de build | A CLI do Capacitor 9 exige **Node ≥ 24**. Dev e testes rodam em Node 22 | — |

### 1.4 Estrutura de diretórios

```
devocional/
├── index.html                 casca HTML + script inline anti-"piscar" de tema
├── package.json               scripts: dev, build, preview, test, importar, android
├── vite.config.ts             base './', define __APP_VERSION__, config do Vitest
├── tsconfig.json
├── capacitor.config.ts        appId, splash, SystemBars
├── README.md                  como rodar, importar conteúdo e gerar APK
├── conteudo/                  ENTRADA de conteúdo (texto simples)
│   ├── adulto.txt
│   ├── jovem.txt
│   └── mulher.txt
├── scripts/
│   ├── parser.mjs             parser puro do formato .txt (testado)
│   └── importar.mjs           CLI: lê conteudo/*.txt e mescla em src/data/*.json
├── src/
│   ├── main.ts                bootstrap, fontes, roteamento, botão voltar, splash
│   ├── env.d.ts               declara __APP_VERSION__
│   ├── data/                  CONTEÚDO compilado (chave "MM-DD")
│   │   ├── adulto.json
│   │   ├── jovem.json         {}
│   │   └── mulher.json        {}
│   ├── core/                  regras de negócio, sem DOM (exceto daywatch e textsize)
│   │   ├── dates.ts           datas locais, MM-DD, bissexto, contagem regressiva, nomes pt-BR
│   │   ├── reading.ts         status do dia, marcar lido, sequência, rótulos
│   │   ├── content.ts         carregar JSON por público, sanitizar, parágrafos, citar()
│   │   ├── state.ts           estado global + pub/sub + persistência
│   │   ├── storage.ts         interface KeyValueStore (Preferences / memória)
│   │   ├── backup.ts          montar e validar backup
│   │   ├── textsize.ts        níveis de tamanho do texto de leitura
│   │   └── daywatch.ts        detectar virada de dia (timer, visibilidade, resume)
│   ├── ui/                    telas e componentes (geram HTML)
│   │   ├── home.ts            tela Hoje
│   │   ├── reader.ts          tela Leitura
│   │   ├── history.ts         tela Histórico
│   │   ├── menu.ts            menu lateral (drawer)
│   │   ├── nav.ts             barra inferior (cápsula)
│   │   ├── feedback.ts        balão, toast, diálogo de confirmação
│   │   ├── backup-ui.ts       exportar e restaurar (integração nativa)
│   │   ├── theme.ts           aplicar tema e barra de status
│   │   ├── router.ts          rotas por hash + History API
│   │   ├── icons.ts           ícones SVG inline
│   │   ├── dom.ts             helpers (esc, html, replayClass, capitalize…)
│   │   └── view.ts            interface View { mount(el) => cleanup }
│   └── styles/
│       └── main.css           ÚNICO arquivo de estilos (tokens + todos os componentes)
├── tests/                     dates, reading, backup, parser, textsize
├── public/                    vazio
├── dist/                      build (ignorado no git)
└── android/                   projeto nativo gerado (ícone e splash ainda padrão do Capacitor)
```

### 1.5 Arquitetura geral

- **SPA em JavaScript puro**, com duas camadas:
  - `src/core/` contém a lógica pura e testável.
  - `src/ui/` cuida da renderização e dos eventos.
- **Telas são "Views"**, objetos com `mount(el: HTMLElement): () => void` (`src/ui/view.ts`). Montar uma tela:
  1. escreve `el.innerHTML = html\`...\`` dentro de `<main id="app">`;
  2. liga **um único handler delegado** (`el.onclick`), que identifica a ação por atributos `data-*`;
  3. assina o estado global;
  4. devolve uma função de limpeza, que remove listeners e para os intervalos.
- **`main.ts`**, a cada mudança de rota:
  1. esconde o balão;
  2. fecha o menu;
  3. chama o cleanup da tela anterior;
  4. monta a nova tela;
  5. atualiza a barra inferior.
- **Barra inferior e menu lateral** são montados uma única vez, como irmãos de `#app` no `<body>`.
- **Não há virtual DOM.** Atualizações parciais são feitas à mão. Exemplos:
  - trocar o card ao mudar de público (`trocarPublico` em `home.ts`);
  - alternar o coração;
  - o tique da contagem regressiva.

### 1.6 Gerenciamento de estado (`src/core/state.ts`)

- **Objeto singleton mutável `state`:**

  | Campo | Tipo | Conteúdo |
  |---|---|---|
  | `hoje` | `ISODate` | Data de hoje |
  | `publico` | `'adulto' \| 'jovem' \| 'mulher'` | Público escolhido |
  | `tema` | `'claro' \| 'escuro' \| 'auto'` | Tema escolhido |
  | `leituras` | `Record<ISODate, RegistroLeitura>` | Registro de leituras |
  | `favoritos` | `ISODate[]` | Datas favoritadas |
  | `tamanhoTexto` | `number` | Índice do nível de tamanho do texto |

- **Pub/sub mínimo:** `subscribe(fn)` / `emit()`. Toda mutação passa por funções exportadas, que gravam no storage e chamam `emit()`:
  - `setPublico`, `setTema`, `registrarLeitura`, `alternarFavorito`, `substituirDados` e `atualizarHoje`;
  - **exceção:** `setTamanhoTexto` grava mas não emite.
- **As telas decidem quando redesenhar** comparando referências. Exemplo: a home redesenha se `state.hoje`, `state.publico` ou `state.leituras` mudou.
- **Valores derivados nunca são salvos.** A sequência e o status de cada dia são recalculados sempre (`calcularSequencia`, `statusDoDia` em `src/core/reading.ts`).

### 1.7 Navegação e roteamento (`src/ui/router.ts`)

| Rota (hash) | Tela |
|---|---|
| `#/` (ou qualquer hash desconhecido) | Hoje |
| `#/ler/AAAA-MM-DD` | Leitura do dia |
| `#/historico` | Histórico do mês atual |
| `#/historico/AAAA-MM` | Histórico de um mês |

- **`irPara(rota)`** usa `history.pushState`. Só a Leitura é empilhada.
- **`trocarPara(rota)`** usa `history.replaceState`. É usado pelas abas da barra inferior e pela troca de mês, então não acumula histórico.
- **`voltar(fallback)`** chama `history.back()` se a tela foi empilhada pelo app; senão, troca para o `fallback`.
- **Botão voltar do Android** (`main.ts`, `App.addListener('backButton')`):
  - menu aberto → fecha o menu;
  - na home → sai do app;
  - em qualquer outra tela → `voltar({ nome: 'home' })`.
- **Barra inferior:** 3 botões só com ícone (Início, Histórico, Menu). Fica **escondida na Leitura** (classe `.bottom-nav.hidden`).

### 1.8 Integrações e serviços externos

- **Nenhum serviço de rede.** Não há API, analytics, crash reporting, fontes remotas nem CDN. Um teste no navegador confirmou zero requisições externas.
- A permissão `android.permission.INTERNET` está no `AndroidManifest.xml` por padrão do Capacitor, mas **não é usada**.
- **Integrações nativas via plugins:**
  - Preferences (dados);
  - Filesystem + Share (exportar backup);
  - `<input type="file">` (restaurar backup);
  - StatusBar;
  - SplashScreen;
  - App (botão voltar e `resume`).

---

## 2. Estrutura visual atual

> Todas as telas ficam numa coluna central de no máximo **520px**, com respiro lateral de 20px mais a safe area.

### 2.1 Tela inicial — "Hoje" (`src/ui/home.ts`, `homeView`)

De cima para baixo:

1. **Cabeçalho** (`.home-head`):
   - À esquerda: dia da semana em minúsculas, pequeno (`.weekday`, 14px, `--text-2`, ex.: "quarta-feira"), e a data grande (`.date-big`, 30px/700, ex.: "2 de dezembro", **sem zero à esquerda**).
   - À direita: **botão da sequência** (`.streak`), uma pílula branca com ícone de chama e número.
     - Chama **âmbar** (`.streak.lit`) se hoje já foi lido no prazo.
     - Chama **cinza** em caso contrário.
     - Ao acender, faz um "bounce".
     - Tocar mostra o balão "Sequência de N dias lidos!".
2. **Seletor de público** (`.pills`, `role="tablist"`):
   - 3 pílulas: Adulto / Jovem / Mulher, num trilho `--surface-2`. A ativa fica branca, com sombra leve.
   - A escolha é salva (`audience`).
   - Trocar faz o card sumir e reaparecer em ~200ms (`.swap-out` → `.swap-in`).
3. **Card do devocional** (`.card.dev-card`, função `cardHTML`):
   - Linha superior: **tag de categoria** (`.tag`, pílula `--accent-soft`) e **coração** (`.icon-btn.fav`).
   - **Título** em Lora 600, 25px (`.dev-title`).
   - **Versículo** em Lora itálico, 16px, `--text-2` (`.verse`), envolvido em aspas “ ” por `citar()`. Aspas internas viram ‘ ’.
   - **Referência** (`.ref`, 13px/600, `--text-3`).
   - **Botão "Ler devocional →"** (`.btn.btn-primary.btn-block`, pílula preta de 52px).
   - **Sem conteúdo para o dia:** estado vazio (`.empty`) com ícone de livro, "Ainda não há devocional cadastrado para este dia" e "Experimente outro público ou volte amanhã."
4. **Card "Sua jornada"** (`.card.journey`, função `jornadaHTML`):
   - Cabeçalho: "Sua jornada" + "Últimos 10 dias".
   - **10 quadradinhos** (`.sq`, 22×22, raio 7) ligados por uma linha horizontal (`.journey-line`). Hoje fica à direita, com um anel escuro (`.is-today::after`).
   - Cores por status:

     | Status | Cor |
     |---|---|
     | No prazo | Verde forte |
     | Atrasado | Verde claro |
     | Não lido | Rosa/vermelho claro |
     | Futuro | Neutro |

   - Entram em cascata (35ms por item).
   - Tocar num quadradinho mostra um balão: "Lido!", "Lido atrasado!" ou "Não lido". **Não navega** para o dia.
   - Legenda com 3 itens: No prazo, Atrasado, Não lido.
5. **Barra inferior flutuante** (fixa, sobreposta ao conteúdo).

### 2.2 Tela de Leitura (`src/ui/reader.ts`, `readerView(data)`)

1. **Barra superior** (`.reader-bar`), que **não é fixa** e rola com a página:
   - à esquerda, voltar (`[data-back]`);
   - à direita (`.reader-tools`): **controle de tamanho do texto** (`.size-ctl`, pílula com "A−" e "A+") e o **coração**.
2. **Conteúdo** (`.reader-body`):
   - tag de categoria;
   - **título** (`.reader-title`, Lora 600, 29px com escala parcial);
   - data longa (`.reader-date`, ex.: "Terça-feira, 1 de dezembro de 2026");
   - **epígrafe** (`blockquote.epigraph`): borda esquerda de 3px em `--accent`, versículo em Lora itálico 17px e `<cite>` com a referência;
   - **texto** (`.reading p`, um `<p>` por parágrafo): Lora 15,5px, entrelinha 1,8, hifenização automática (`hyphens: auto`).
3. **Rodapé** (`.reader-foot`):
   - **Se o dia é hoje:** botão desabilitado com cadeado, "Liberado em 05h 12min 09s", com contagem até a meia-noite local, atualizada a cada 1s. À meia-noite vira um botão ativo "Ler o devocional de hoje", que leva à home do novo dia.
   - **Se o dia é passado:** botão "Voltar ao histórico".
4. **Regras:**
   - **abrir a tela já marca o dia como lido**, se houver conteúdo;
   - datas futuras redirecionam para a home;
   - sem conteúdo, mostra estado vazio, sem coração e sem controle de tamanho;
   - a barra inferior fica oculta.
5. **Tamanho do texto:**
   - 6 níveis: 88%, 100%, 115%, 130%, 150%, 170% (`src/core/textsize.ts`).
   - Aplicado pela variável CSS `--read-scale` no `<html>`.
   - Afeta só **título** (escala atenuada para 60%), **versículo**, **referência** e **parágrafos** da Leitura.
   - Cada toque mostra um balão "Texto 130%". O botão fica apagado no limite.

### 2.3 Categorias e biblioteca

**Não existem.**
- A categoria é um texto livre por devocional (ex.: "Esperança", "Igreja"), exibido só como **tag** no card e na leitura.
- Não há lista de categorias, filtro, busca, biblioteca nem índice de conteúdos.
- A única forma de chegar a um devocional que não é o de hoje é pelo **Histórico**, por data.

### 2.4 Favoritos

**Não há tela de favoritos.** O recurso se limita a:
- alternar o coração na home (dia de hoje) e na Leitura (dia aberto), com "bounce" ao marcar;
- um coraçãozinho preenchido (`.fav-mini`) nas linhas do Histórico.

Favoritos são datas completas (`AAAA-MM-DD`), **independentes do público**. Não há como listar só os favoritos.

### 2.5 Planos de leitura

**Não existem.** Ficaram fora de escopo por decisão de produto, junto com conquistas, ranking, comentários, compartilhamento social e notificações.

### 2.6 Configurações

**Não há tela de configurações dedicada.** O que existe:
- **Menu lateral** (`src/ui/menu.ts`): painel que desliza da **direita**, com largura `min(330px, 86vw)`, fundo `--bg` e cantos esquerdos de 26px. Seções:
  - **Tema:** controle segmentado Claro / Escuro / Auto (`.segmented`, `role="radiogroup"`). "Auto" segue o sistema.
  - **Dados:** "Exportar histórico" e "Restaurar backup" (`.drawer-list` / `.drawer-item`).
  - **Sobre o app:** "Devocional — Versão 1.0.2 · uso pessoal, funciona offline" (`.drawer-about`).
- **Tamanho do texto:** só na tela de Leitura, não no menu.
- **Troca de público:** fica na home, por decisão de produto.

### 2.7 Outras telas e funcionalidades

- **Histórico** (`src/ui/history.ts`, `historyView(mes?)`):
  - Título "Histórico" (30px/700) e navegação de mês com setas. "Próximo mês" fica desabilitado no mês atual.
  - **Lista de todos os dias do mês, em ordem crescente**, num card. Cada linha (`.day-row`, mínimo 56px) tem:
    - quadradinho de status de 16px;
    - número do dia e dia da semana abreviado;
    - título do devocional, ou "Não cadastrado" / "Ainda não disponível";
    - coração, se favorito;
    - cadeado, se futuro.
  - O dia de hoje tem o número em `--accent`. Dias futuros ficam com opacidade 0,45 e não são clicáveis.
  - Dia passado com conteúdo abre a Leitura. Dia sem conteúdo mostra o balão "Sem conteúdo cadastrado".
  - A lista **não rola automaticamente** até hoje.
- **Feedback** (`src/ui/feedback.ts`):
  - **Balão** (`mostrarBalao`): posicionado acima do elemento tocado, some em ~1,4s.
  - **Toast** (`toast`): faixa acima da barra inferior; vermelho em erro.
  - **Diálogo de confirmação** (`confirmar`): usado antes de restaurar um backup.
- **Backup** (`src/ui/backup-ui.ts`):
  - Exportar: grava `devocional-backup-AAAA-MM-DD.json` no cache e abre a folha de compartilhar. No navegador, baixa o arquivo.
  - Restaurar: seletor de arquivo, validação, confirmação e substituição.
- **Virada do dia automática** (`src/core/daywatch.ts`):
  - mecanismos: timer até a meia-noite, checagem a cada 30s, evento `visibilitychange` e `resume` do Capacitor;
  - efeito: a home troca para o novo dia sozinha.
- **Splash nativa:** imagem **padrão do Capacitor**, com fundo `#F6F4EF`. É escondida após o primeiro quadro renderizado.

---

## 3. Sistema de design atual

### 3.1 Paleta (tokens em `src/styles/main.css`)

Os tokens ficam em `:root` (claro) e `:root[data-theme='dark']` (escuro).

| Token | Claro | Escuro | Uso |
|---|---|---|---|
| `--bg` | `#F6F4EF` | `#131210` | Fundo da página, do menu e da splash (claro) |
| `--surface` | `#FFFFFF` | `#1D1C19` | Cards, pílula ativa, diálogo |
| `--surface-2` | `#EFEBE4` | `#292724` | Trilhos (pílulas, segmentado, tamanho), botão bloqueado, estado vazio |
| `--ink` | `#1C1B19` | `#F1EDE6` | Botão primário, balão, toast, anel do "hoje" |
| `--on-ink` | `#FFFFFF` | `#151412` | Texto sobre `--ink` |
| `--text` | `#1C1B19` | `#F1EDE6` | Texto principal |
| `--text-2` | `#6B665D` | `#B0AA9F` | Texto secundário (dia da semana, versículo no card, legenda) |
| `--text-3` | `#858076` | `#8D877C` | Texto terciário (referência, datas, "muted") |
| `--line` | `#E7E2D8` | `#2F2D29` | Divisórias, linha da jornada |
| `--accent` | `#E0952A` | `#F2AE48` | Chama acesa, borda da epígrafe, dia de hoje no histórico, foco |
| `--accent-soft` | `#FBEEDB` | `#3A2C17` | Fundo da tag de categoria |
| `--heart` | `#E0524A` | `#F0706A` | Coração favoritado |
| `--st-prazo` | `#2F8A55` | `#4BB174` | Status "lido no prazo" |
| `--st-atrasado` | `#A9DCB8` | `#2D5E40` | Status "lido atrasado" |
| `--st-nao-lido` | `#F3C5BF` | `#6B3934` | Status "não lido" |
| `--st-futuro` | `#E4DFD5` | `#2D2B27` | Status "futuro" |
| `--nav-bg` | `#141413` | `#050505` | Cápsula da barra inferior |
| `--nav-fg` | `rgba(255,255,255,.55)` | `rgba(255,255,255,.5)` | Ícone inativo na barra |
| `--nav-fg-on` | `#FFFFFF` | (herda) | Ícone ativo na barra |

**Cores fixas fora dos tokens** (precisam ser migradas numa reformulação):
- `.toast-erro`: `#B3382F` com texto `#fff`.
- Botão ativo da barra: `rgba(255,255,255,.13)`.
- Sombra da pílula e do segmentado ativos: `0 1px 3px rgba(0,0,0,.08)`.
- Backdrops: `rgba(10,8,5,.38)` no menu e `rgba(10,8,5,.42)` no diálogo.
- Fora do CSS:
  - `devocional/index.html`: `<meta name="theme-color" content="#F6F4EF">`. Atualizado em runtime por `theme.ts`, que lê `--bg`.
  - `devocional/capacitor.config.ts`: `android.backgroundColor` e `SplashScreen.backgroundColor` = `#F6F4EF`, fixos no tema claro.
  - `devocional/android/app/src/main/res/values/`: cores padrão do Capacitor, não personalizadas.

### 3.2 Tipografia

| Família | Token | Onde |
|---|---|---|
| Fonte do sistema (`system-ui, -apple-system, 'Segoe UI', Roboto, …`) | `--font-ui` | Toda a interface |
| **Lora** (local, `@fontsource/lora`, pesos 400, 400 itálico e 600; subset latin) | `--font-read` | Títulos de devocional, versículos e texto de leitura |

As fontes são importadas em `src/main.ts` (`@fontsource/lora/latin-400.css`, `latin-400-italic.css`, `latin-600.css`).

### 3.3 Hierarquia tipográfica (valores reais)

| Elemento | Classe | Família | Tamanho / peso / entrelinha |
|---|---|---|---|
| Data da home | `.date-big` | UI | 30px / 700 / 1.1, `letter-spacing -0.02em` |
| Título de tela | `.screen-title` | UI | 30px / 700, `-0.02em` |
| Título na leitura | `.reader-title` | Lora | `calc(29px * (1 + (escala − 1) × 0.6))` / 600 / 1.22 |
| Título no card | `.dev-title` | Lora | 25px / 600 / 1.25 |
| Título do menu | `.drawer-head h2` | UI | 22px / 700 |
| Título do diálogo | `.dialog h2` | UI | 18px / 700 |
| Epígrafe (leitura) | `.epigraph p` | Lora itálico | `17px × escala` / 1.6 |
| Número do dia | `.day-num` | UI | 17px / 700, `tabular-nums` |
| Versículo (card) | `.verse` | Lora itálico | 16px / 1.6 |
| Cabeçalho da jornada, mês, título do vazio, sequência | `.journey-head h3`, `.month-label`, `.empty-title`, `.streak` | UI | 16px / 600–700 |
| Texto de leitura | `.reading p` | Lora | `15.5px × escala` / **1.8**, `margin-bottom 1.15em` |
| Corpo base, botões | `body`, `.btn` | UI | 15px / 1.45 (botões 600) |
| Título no histórico | `.day-title` | UI | 14.5px (uma linha, reticências) |
| Dia da semana, pílulas, segmentado, toast | — | UI | 14px / 500–600 |
| Data na leitura | `.reader-date` | UI | 13.5px |
| Referência, legenda da jornada, balão | `.ref`, `.journey-head .muted`, `.balloon` | UI | 13px / 600 |
| Tag, legenda, rótulo do menu | `.tag`, `.legend`, `.drawer-label` | UI | 12.5px (rótulo em caixa alta, `0.06em`) |
| Dia da semana no histórico | `.day-num small` | UI | 11px |

**Não existe escala tipográfica em tokens.** Todos os tamanhos são valores literais em px. A única variável tipográfica é `--read-scale`.

### 3.4 Espaçamentos e dimensões

**Não há tokens de espaçamento.** Valores literais em px. Os recorrentes são 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 30 e 34.

| Elemento | Medidas |
|---|---|
| Container `#app` | `max-width: 520px`; padding = safe area + 22px (topo) / 20px (laterais) / 112px (base, por causa da barra; 32px na Leitura via `body:has(.reader)`) |
| Card | `padding: 22px`; espaço entre cards: 16px |
| Botões principais | `min-height: 52px` (46px no diálogo) |
| Botões de ícone | 44×44 |
| Pílulas, segmentado, itens do menu | Pílulas e segmentado: mínimo 44px; itens do menu: 54px |
| Linha do histórico | Mínimo 56px |
| Barra inferior | Botões 60×48, padding 6, gap 4, `bottom: safe + 16px` |
| Controle de tamanho | Botões 48×44 |
| Jornada | Células `flex: 1 1 0` (máx. 44px de largura, 44px de altura); quadrado interno fixo 22×22 |

### 3.5 Bordas, arredondamentos e sombras

- **Raios:**

  | Raio | Onde |
  |---|---|
  | `--r-card: 22px` | Cards e diálogo |
  | `--r-btn: 999px` | Botões. O valor `999px` também aparece **literal** em `.tag`, `.pills`, `.pill`, `.segmented`, `.size-ctl`, `.streak` e `.bottom-nav` |
  | 26px | Menu lateral (lado esquerdo) |
  | 18px | Listas do menu |
  | 16px | Toast |
  | 14px | Linha do histórico |
  | 10px | Balão e anel do "hoje" |
  | 7px | Quadradinho de status |
  | 5px | Quadradinho pequeno |
  | 3px | Ponto da legenda |
  | 50% | Botões de ícone e ícone do estado vazio |

- **Bordas:** quase inexistentes, por princípio de design. Só aparecem em:
  - divisórias de 1px `--line` (histórico e menu);
  - borda esquerda de 3px `--accent` na epígrafe;
  - anel de 2px `--ink` no "hoje";
  - divisória interna do `.size-ctl` (`inset 1px 0 0 var(--line)`).
- **Sombras:**
  - `--shadow`: `0 1px 2px rgba(40,32,20,.04), 0 8px 24px rgba(40,32,20,.05)`. No escuro é `none`.
  - `--shadow-nav`: `0 10px 30px rgba(0,0,0,.22)`. No escuro: `0 10px 30px rgba(0,0,0,.5), 0 0 0 1px rgba(255,255,255,.07)`.
  - Sombra literal das pílulas ativas.

### 3.6 Ícones

- **Sem biblioteca.** São SVGs inline desenhados à mão em `src/ui/icons.ts`.
  - Grid 24×24, traço `stroke-width 1.8` e `stroke="currentColor"`, então herdam a cor.
  - Todos levam `aria-hidden="true"`.
- **Ícones existentes:** `home`, `history` (calendário), `menu` (3 linhas), `heart`, `flame`, `back`, `chevronLeft`, `chevronRight`, `arrowRight`, `lock`, `unlock`, `close`, `share`, `restore`, `info`, `book`, `textSmaller` ("A−"), `textLarger` ("A+").
- O CSS depende de duas classes internas dos SVGs: `heart-shape`, que preenche o coração favoritado, e `flame-shape`, que muda a opacidade da chama.
- **Ícone do app** (launcher) e **splash:** padrão do Capacitor, sem identidade própria. Estão em `android/app/src/main/res/mipmap-*` e `drawable*/splash.png`.

### 3.7 Componentes visuais (classes CSS reutilizáveis)

`.card`, `.tag`, `.btn` (+ `.btn-primary`, `.btn-secondary`, `.btn-ghost`, `.btn-locked`, `.btn-block`), `.icon-btn`, `.fav`/`.fav.on`, `.sq` (+ `.sq-prazo`, `.sq-atrasado`, `.sq-nao_lido`, `.sq-futuro`, `.sq-sm`), `.empty`, `.pills`/`.pill`, `.segmented`, `.balloon`, `.toast`, `.dialog`, `.muted`.

### 3.8 Padrões visuais compartilhados

- Fundo bege quente, cards brancos sem borda e com sombra suave; tudo muito arredondado.
- Pílula ativa = branca sobre trilho `--surface-2`. É o mesmo padrão em `.pills`, `.segmented` e `.size-ctl`.
- Ação principal = pílula preta (`--ink`) de largura total.
- Serifada (Lora) para conteúdo devocional; sans do sistema para a interface.
- **Animações:**

  | Animação | Duração | Onde |
  |---|---|---|
  | Entrada de tela | 0,28s | Todas as telas |
  | Troca de card | 0,12s + 0,2s | Home, ao mudar de público |
  | Cascata dos quadradinhos | 0,32s + 35ms por item | Jornada |
  | Bounce | 0,45s | Coração e chama |
  | "Pop" | 0,35s | Botão liberado à meia-noite |
  | Menu | 0,3s | Menu lateral |
  | Balão / toast / diálogo | ~0,2s | Feedback |

- Tudo é desligado com `prefers-reduced-motion: reduce`.

### 3.9 Temas claro e escuro

**Suportados.**
- **Como funciona:** o atributo `data-theme="light|dark"` no `<html>` controla os tokens.
- **Aplicação:** `src/ui/theme.ts` (`aplicarTema`, `iniciarTema`):
  - resolve "auto" via `matchMedia('(prefers-color-scheme: dark)')` e escuta mudanças do sistema;
  - atualiza `<meta name="theme-color">`;
  - ajusta os ícones da barra de status (`StatusBar.setStyle`).
- **Anti-flash:** um script inline em `index.html` aplica o tema antes do CSS. Ver limitação no item 8.3.

---

## 4. Componentes e reutilização

Não há componentes no sentido de framework. Os "componentes" são **funções que retornam HTML em string**, **funções imperativas de DOM** ou **classes CSS**.

| Componente | Arquivo | Tipo | Compartilhado? |
|---|---|---|---|
| `homeView` (+ `cardHTML`, `jornadaHTML`) | `src/ui/home.ts` | View + funções de string | Só na home |
| `readerView(data)` | `src/ui/reader.ts` | View | Só na leitura |
| `historyView(mes)` | `src/ui/history.ts` | View | Só no histórico |
| `montarNav` / `atualizarNav` | `src/ui/nav.ts` | DOM imperativo | Global (fora das telas) |
| `montarMenu` / `abrirMenu` / `fecharMenu` | `src/ui/menu.ts` | DOM imperativo | Global |
| `mostrarBalao` / `esconderBalao` | `src/ui/feedback.ts` | DOM imperativo | Home, histórico, leitura |
| `toast` | `src/ui/feedback.ts` | DOM imperativo | Backup (menu) |
| `confirmar` | `src/ui/feedback.ts` | DOM imperativo (Promise) | Restaurar backup |
| `icons` | `src/ui/icons.ts` | Strings SVG | Todas as telas |
| `exportarHistorico` / `restaurarBackup` | `src/ui/backup-ui.ts` | Ações | Menu |
| `esc`, `html`, `replayClass`, `reducedMotion`, `capitalize` | `src/ui/dom.ts` | Helpers | Todas as telas |

**Duplicações relevantes:**
- O **estado vazio** (`.empty` com ícone de livro) está escrito duas vezes: em `home.ts` (`cardHTML`) e em `reader.ts`.
- O **botão de favoritar**, com seus atributos `aria-*`, aparece duplicado em `home.ts` e `reader.ts`, assim como a lógica de alternar.
- O **trilho com opção ativa branca** é o mesmo visual com três nomes de classe: `.pills`, `.segmented` e `.size-ctl`.
- Os **quadradinhos de status** são reaproveitados (`.sq-*`) na jornada, no histórico e na legenda (`.dot.sq-*`).

**Centralização de estilo:**
- Há **um único arquivo CSS**, com tokens em variáveis no topo (cores, sombras, 2 raios, fontes, safe areas, `--read-scale`).
- **Não há:** tokens de espaçamento e de escala tipográfica, arquivo de tema separado, tokens em TS/JSON, nem geração de cores nativas a partir dos tokens.
- **Variáveis CSS manipuladas por JS:**
  - `--read-scale`, em `src/core/textsize.ts` (`aplicarEscala`);
  - `--arrow-x`, na seta do balão, em `feedback.ts`;
  - `--i`, índice da cascata, em `home.ts`;
  - `--sq-c`, cor do quadradinho, definida nas classes `.sq-*`.

---

## 5. Experiência do usuário (UX)

### 5.1 Fluxos

- **Primeiro acesso:**
  - Splash padrão do Capacitor, depois a home direto. Não há onboarding nem explicação.
  - Público padrão "Adulto", tema "Auto", tamanho do texto 100%.
  - A jornada mostra os 10 dias anteriores como "Não lido" (vermelho claro), porque não há leituras. A sequência começa em 0.
- **Devocional do dia:** 1 toque ("Ler devocional"). Se o público escolhido não tem conteúdo para hoje, aparece o estado vazio.
- **Início e continuidade de uma leitura:**
  - **Abrir a leitura já conta como lido.** Não há ação de "concluir".
  - Não há memória da posição de rolagem nem "continuar de onde parou".
  - Ao sair e voltar, a leitura reabre do topo.
- **Navegação entre conteúdos:**
  - Não há "anterior/próximo" dentro da leitura.
  - Dias passados só são acessíveis pelo **Histórico** (lista por mês).
  - Os quadradinhos da jornada **não navegam**; só mostram um balão.
  - Não há busca nem acesso por categoria.
- **Favoritos:** marcar e desmarcar é imediato (coração com bounce), mas **não existe onde consultar os favoritos**, a não ser varrendo o histórico mês a mês.
- **Progresso:**
  - **Sequência:** só leituras no prazo contam. Se hoje ainda não foi lido, a contagem começa de ontem.
  - **Jornada:** 10 dias.
  - **Histórico:** cores por dia.
- **Configurações de leitura:**
  - Só o tamanho do texto (A−/A+), que vale para a tela de leitura.
  - Tema fica no menu lateral, não na leitura.
  - Não há ajuste de entrelinha, fonte nem margem.

### 5.2 Problemas e oportunidades identificados

1. **"Abrir = lido".** Um toque acidental conta como leitura e mexe na sequência. Uma ação explícita de concluir, ou um critério de rolagem até o fim, seria mais fiel.
2. **Dias sem conteúdo aparecem como "Não lido" (vermelho).** Com só 2 devocionais cadastrados, quase toda a jornada e o histórico ficam vermelhos, o que desmotiva. Seria melhor distinguir "sem conteúdo" de "não lido".
3. **Status comunicado só por cor:**
   - os quadradinhos diferem apenas na cor, verde × verde claro × rosa, sem forma, ícone ou texto;
   - contraste dos quadradinhos contra o card: 1,5:1 no claro e 1,8–2,3:1 no escuro;
   - isso é problema para daltonismo (verde/vermelho) e para baixa visão.
4. **Contraste de texto pequeno:**

   | Combinação | Contraste | Onde |
   |---|---|---|
   | `--text-3` `#858076` sobre `#F6F4EF` | 3,57:1 | Referências, datas, "muted" |
   | `--text-3` sobre branco | 3,93:1 | idem |
   | `--accent` sobre branco ou bege | ~2,25:1 | Número do dia de hoje no histórico |

   Todos ficam abaixo de AA (4,5:1) para texto pequeno. Os textos principais estão bem: `--text-2` sobre o fundo dá 5,19:1, e o tema escuro passa em geral.
5. **Público com público-alvo idoso:**
   - o tamanho do texto só afeta a leitura; home, histórico e menu ficam fixos;
   - a interface usa px fixos;
   - **não foi verificado em aparelho** se a WebView segue o tamanho de fonte do sistema Android (por padrão, `textZoom` = 100);
   - a barra inferior tem **só ícones**, sem rótulos de texto;
   - balões somem em 1,4s, o que pode ser rápido demais.
6. **Hifenização automática** quebra palavras como "Je-sus" e "ques-tões". Pode incomodar no texto devocional.
7. **Data sem zero à esquerda** ("1 de dezembro"). O usuário escreveu "01 de dezembro" ao colar conteúdo, o que pode indicar a preferência dele.
8. **Botão de rodapé "Liberado em …"**: comunica um bloqueio do *próximo* devocional dentro da tela do atual. A semântica pode confundir.
9. **Histórico:**
   - lista longa em ordem crescente, sem rolar até hoje;
   - a categoria não aparece;
   - não há visão de calendário em grade.
10. **Acessibilidade estrutural:**
    - `role="tablist"` nas pílulas sem `tabpanel` nem navegação por setas;
    - `role="radiogroup"` no tema sem setas;
    - menu e diálogo sem *focus trap*;
    - por outro lado, existem `aria-label` em todos os botões de ícone, alvos ≥ 44px na maioria dos controles e suporte a `prefers-reduced-motion`.
11. **Coração na home** favorita o dia de hoje antes da leitura. É coerente, mas não fica claro o que é um "favorito" sem uma tela para consultá-los.
12. **Splash e ícone padrão do Capacitor:** primeira impressão sem identidade visual.

---

## 6. Conteúdo e dados

### 6.1 Origem e pipeline

```
conteudo/<publico>.txt  --(npm run importar: scripts/importar.mjs + scripts/parser.mjs)-->  src/data/<publico>.json  --(build Vite)-->  chunk JS por público dentro do APK
```

- O **conteúdo é embutido no app.** Para adicionar devocionais é preciso gerar um novo APK; não há download.
- **Formato de entrada** (`.txt`):
  - blocos `=== MM-DD ===` com os campos `categoria:`, `titulo:`, `versiculo:`, `referencia:` e `texto:`;
  - o texto vai até o próximo bloco, com parágrafos separados por linha em branco;
  - `### JOVEM` / `### MULHER` trocam o público dentro de um arquivo.
- **O importador:**
  - converte parágrafos em `\n\n` e junta quebras de linha internas com espaço;
  - escapa aspas, via `JSON.stringify`;
  - valida os 5 campos e a data (aceita `02-29`);
  - ignora, com aviso, blocos com "COLE AQUI", incompletos ou com data inválida;
  - **mescla** com o JSON existente: a mesma chave é sobrescrita e o resto é preservado.

### 6.2 Estrutura dos dados de conteúdo

```json
// src/data/adulto.json — chave "MM-DD" (sem ano: o mesmo livro todo ano)
"12-01": {
  "categoria": "Igreja",
  "titulo": "Obediente à visão celestial – 1",
  "versiculo": "Enquanto seguia pelo caminho, … “Saulo, Saulo, por que você Me persegue?”",
  "referencia": "Atos 9:3, 4",
  "texto": "Parágrafo 1…\n\nParágrafo 2…"
}
```

**Conteúdo atual:**

| Público | Datas cadastradas |
|---|---|
| `adulto.json` | `09-10` ("Perdoar e esquecer", Esperança) e `12-01` ("Obediente à visão celestial – 1", Igreja) |
| `jovem.json` | `{}` |
| `mulher.json` | `{}` |

### 6.3 Carregamento

- `src/core/content.ts`, função `carregarLivro(publico)`:
  - faz `import()` dinâmico do JSON; o Vite gera um chunk por público;
  - guarda o resultado em cache num `Map`;
  - passa por `sanitizeLivro`, que descarta chaves ou entradas inválidas, para nunca quebrar a UI.
- `devocionalDoDia(livro, data)` busca pela chave `MM-DD` da data.
- O dia **29/02** só é consultado em anos bissextos, porque o calendário não gera essa data nos outros anos.
- `paragrafos(texto)` divide em `\n\n` e cada parte vira um `<p>`.
- `citar(versiculo)` envolve o versículo em “ ” e troca aspas internas por ‘ ’.

### 6.4 Organização por data e categoria

- **Por data:** é a única organização. "Hoje" vem sempre do **relógio real do aparelho, no fuso local** (`todayISO()` em `src/core/dates.ts`, sem `toISOString`).
- **Por categoria:** **não há.** A categoria é texto livre, sem taxonomia, lista fixa, cor ou ícone associado.

### 6.5 Persistência (`@capacitor/preferences`, um JSON por chave)

| Chave | Conteúdo |
|---|---|
| `leituras` | `{ "AAAA-MM-DD": { "lido": true, "lido_em": "AAAA-MM-DD", "publico": "adulto" } }` |
| `favoritos` | `["AAAA-MM-DD", …]` (ordenado) |
| `audience` | `"adulto" \| "jovem" \| "mulher"` |
| `tema` | `"claro" \| "escuro" \| "auto"` |
| `tamanho_texto` | Índice 0–5 em `ESCALAS` |

- **Regras de leitura:**
  - **no prazo:** `lido_em` ≤ a própria data;
  - **atrasado:** lido depois, pelo histórico;
  - a primeira leitura registrada nunca é sobrescrita.
- **Sequência:** nunca é salva; é calculada andando para trás.
- **Backup** (`src/core/backup.ts`):
  - formato `{ versao: 1, exportado_em, leituras, favoritos }`;
  - **não inclui** público, tema nem tamanho do texto;
  - a restauração valida tudo antes de gravar e pede confirmação.
- **Camada de armazenamento:** a interface `KeyValueStore` (`src/core/storage.ts`) permite trocar o backend. Também existe `MemoryStore`.

### 6.6 Imagens, capas e ilustrações

**Não existem.** Não há imagens de conteúdo, capas, ilustrações nem fotos.
- A pasta `devocional/public/` está vazia.
- Os únicos elementos gráficos são os ícones SVG inline.
- O ícone do app e a splash são os padrão do Capacitor.

---

## 7. Responsividade e dispositivos

- **Mobile-first:** sim. Layout de **coluna única**, com `max-width: 520px` centralizada (`#app`).
- **Media queries:** nenhuma de largura ou altura. Só `prefers-reduced-motion` (CSS) e `prefers-color-scheme` (JS, para o tema "auto").
- **Safe areas:** tratadas com `max(env(safe-area-inset-*), var(--safe-area-inset-*))`. A variável vem do `SystemBars` do Capacitor. O app roda edge-to-edge (`viewport-fit=cover`).
- **Resoluções consideradas:**
  - verificação visual feita só em navegador Chromium (Playwright), com viewport **390×844** e escala 2×;
  - **não houve teste em aparelho físico nem emulador**;
  - telas pequenas (≤ 340px), tablets e paisagem **não foram testados**.
- **Mobile × desktop:** não há versão desktop. No navegador largo, a coluna de 520px fica centralizada; a barra inferior continua flutuante no centro e o menu lateral continua com até 330px.
- **Limitações conhecidas ou prováveis:**
  - **jornada:** são 10 células por linha, cada uma com 1/10 da largura e quadrado fixo de 22px. Abaixo de ~320px de largura útil os quadrados ficam quase encostados;
  - **orientação:** não está travada no `AndroidManifest.xml`. A paisagem funciona, mas a barra inferior e o título grande consomem bastante altura;
  - **fonte do sistema:** unidades em px e, provavelmente, `textZoom` 100 da WebView. Não confirmado se o app respeita o tamanho de fonte do Android;
  - **barra de leitura:** o topo da Leitura (voltar, A−/A+, coração) **não é fixo**; some ao rolar textos longos.

---

## 8. Estado atual e pontos de atenção

### 8.1 Funcionalidades concluídas (testadas no navegador)

- Home com:
  - data;
  - sequência (chama acesa/apagada, bounce);
  - seletor de público persistido;
  - card do dia;
  - favoritar;
  - jornada com balões;
  - estado vazio.
- Leitura com:
  - epígrafe e texto em Lora;
  - marcação de leitura;
  - contagem até a meia-noite;
  - liberação automática à meia-noite;
  - "Voltar ao histórico" para dias passados;
  - **controle de tamanho do texto (6 níveis, persistido)**.
- Histórico mensal com status, favoritos, bloqueio de futuros e balão para dia sem conteúdo.
- Menu lateral: tema Claro/Escuro/Auto, exportar backup (Share), restaurar backup (validação + confirmação), versão.
- Virada de dia automática, inclusive ao voltar do segundo plano.
- Botão voltar do Android.
- Importador de conteúdo com mesclagem e avisos.
- 40 testes unitários:
  - datas, 29/02 e contagem;
  - status e sequência (virada de mês e ano, atraso);
  - backup;
  - parser;
  - tamanho do texto.
- APK de debug 1.0.2 gerado e assinado.

### 8.2 Em desenvolvimento

Nada em andamento no código. **Pendências não técnicas:**
- conteúdo de **jovem** e **mulher**;
- devocionais além de 10/09 e 01/12;
- ícone e splash próprios.

### 8.3 Problemas conhecidos

1. **Assinatura do APK em risco:**
   - a chave de debug (certificado SHA-256 `32cce469…9e7cb`) existe **só no container de nuvem** atual (`/root/.android/debug.keystore`);
   - o repositório continua **público**, e a mudança para privado (necessária para guardar a chave) depende do usuário;
   - se a chave se perder, o próximo APK não instala por cima. Seria preciso exportar o backup, desinstalar e reinstalar.
2. **"Piscar" de tema no Android:**
   - o script anti-flash em `index.html` lê `localStorage['CapacitorStorage.tema']`, mas no Android o Preferences grava em SharedPreferences;
   - por isso, no app nativo o script sempre cai em "auto" até o JS carregar;
   - com tema forçado diferente do sistema, pode haver um breve quadro no tema errado.
3. **Splash sempre clara:** `#F6F4EF`, mesmo no tema escuro.
4. **Splash pode travar:** se `carregarEstado()` falhar antes de `SplashScreen.hide()`, a splash fica na tela (`launchAutoHide: false`, em `main.ts` → `iniciar()`).
5. **`npm run android`** chama `npx cap sync`, que falha com Node 22. O comando que funciona hoje (no `CLAUDE.md`) é `npx -y -p node@24 node node_modules/@capacitor/cli/bin/capacitor sync android`.
6. **Código morto pequeno:** `podeVoltar` (`src/ui/router.ts`) e `$` (`src/ui/dom.ts`) não são usados. A regra `.reader .reader-foot { padding-bottom: 0 }` é redundante.
7. Itens de UX e contraste do item 5.2.

### 8.4 Limitações técnicas

- **Conteúdo embutido:** cada lote de devocionais exige build + APK.
- **Re-render por `innerHTML`:**
  - estados locais de tela (foco, rolagem) se perdem quando a tela é redesenhada;
  - atualizações finas são feitas à mão.
- **Navegação:**
  - a pilha de rotas é rasa por design (só a Leitura é empilhada);
  - rotas novas exigem mexer em `lerRota`/`hrefDe` e no `switch` de `main.ts`.
- **Build e assinatura:** requer Android SDK + Node 24; a assinatura é de debug, sem chave de release.
- **Plataformas:** sem iOS configurado.

### 8.5 O que pode ser reformulado livremente

- Todo o CSS: cores, tipografia, espaçamentos, raios, sombras, animações e layout de cada tela.
- O markup visual dentro das template strings (estrutura de cards, ordem visual, textos de interface).
- Os ícones (`src/ui/icons.ts`), desde que mantenham `currentColor` ou a lógica de preenchimento equivalente do coração e da chama.
- Aparência da barra inferior, do menu, do balão, do toast e do diálogo.
- Ícone do app e splash (`android/app/src/main/res/…`, `capacitor.config.ts`).
- Textos de interface: rótulos, mensagens e o nome visível.

### 8.6 O que exige cuidado (contratos que o código depende)

1. **Atributos `data-*` usados como ganchos de evento:**
   - Home: `data-ler`, `data-fav`, `data-publico`, `data-dia`, `data-streak`, `data-card`.
   - Leitura: `data-back`, `data-back-hist`, `data-next`, `data-countdown`, `data-size`.
   - Histórico: `data-mes`.
   - Barra inferior e menu: `data-tab`, `data-tema`, `data-acao`, `data-close`.
   - Diálogo: `data-r`.

   Renomear exige ajustar os handlers.
2. **Classes lidas ou alternadas por JS:**
   - `.streak .flame` (bounce);
   - `.fav` / `.on`;
   - `.active` (pílulas, abas, tema);
   - `.swap-out`, `.swap-in`, `.bounce`, `.pop`, `.enter`;
   - `.bottom-nav.hidden`, `.drawer-root.open`, `.drawer` (foco), `.balloon.show`, `.toast.show`, `.dialog-backdrop.show`;
   - `.day-title` (âncora do balão no histórico);
   - `.reader` (usada no `body:has(.reader)`);
   - `.sq-<status>`, gerada a partir do nome do status: `prazo`, `atrasado`, `nao_lido`, `futuro`.
3. **Variáveis CSS:**
   - `--read-scale` é escrita por JS. Qualquer novo estilo de leitura deve usá-la para respeitar o tamanho escolhido;
   - `--bg` é lida por `theme.ts` para a cor do `theme-color`;
   - o atributo `data-theme="light|dark"` controla o tema.
4. **Persistência:** nomes das chaves (`leituras`, `favoritos`, `audience`, `tema`, `tamanho_texto`), formato dos registros e formato do backup (`versao: 1`). Mudar quebra dados já salvos no celular e backups exportados.
5. **Formato do conteúdo:** chave `MM-DD`, os 5 campos e `\n\n` entre parágrafos. É usado pelo importador, pelo sanitizador e pelos testes.
6. **Regras de negócio** em `src/core/reading.ts`: status, sequência e "não sobrescrever leitura". São cobertas por testes.
7. **Rotas** (`#/`, `#/ler/…`, `#/historico/…`) e a lógica de `irPara`/`trocarPara`/`voltar`, das quais depende o botão voltar do Android.
8. **Identidade Android:** `applicationId` e a chave de assinatura. Mudar qualquer um impede atualizar por cima.
9. **Acessibilidade existente:** `aria-label`, alvos ≥ 44px e `prefers-reduced-motion`. Não regredir.

---

## 9. Mapa de arquivos importantes

| Caminho | Responsabilidade |
|---|---|
| `devocional/index.html` | Casca HTML: viewport `viewport-fit=cover`, `theme-color`, `<main id="app">`, script inline anti-flash de tema |
| `devocional/src/main.ts` | Entrada: importa fontes e CSS, carrega o estado, aplica tema e escala, monta barra e menu, liga o roteador, trata o voltar do Android e esconde a splash |
| `devocional/src/styles/main.css` | **Todo o estilo**: tokens (claro e escuro), base, componentes e telas, separados por comentários (`Home`, `Leitura`, `Histórico`, `Navegação inferior`, `Menu lateral`, `Balão`, `Toast`, `Diálogo`, `Movimento reduzido`) |
| `devocional/src/ui/theme.ts` | Resolve e aplica o tema (`data-theme`), `theme-color` e barra de status |
| `devocional/src/ui/home.ts` | Tela Hoje (`homeView`, `cardHTML`, `jornadaHTML`) |
| `devocional/src/ui/reader.ts` | Tela Leitura (`readerView`): conteúdo, tamanho do texto, favoritar, contagem e virada |
| `devocional/src/ui/history.ts` | Tela Histórico (`historyView`): mês, lista de dias, status |
| `devocional/src/ui/menu.ts` | Menu lateral: tema, exportar/restaurar, sobre |
| `devocional/src/ui/nav.ts` | Barra inferior em cápsula (Início, Histórico, Menu) |
| `devocional/src/ui/feedback.ts` | Balão, toast e diálogo de confirmação |
| `devocional/src/ui/icons.ts` | Todos os ícones SVG |
| `devocional/src/ui/dom.ts` | Helpers de HTML (`esc`, `html`), animação (`replayClass`), `reducedMotion`, `capitalize` |
| `devocional/src/ui/router.ts` | Rotas por hash, `irPara`, `trocarPara`, `voltar`, `onRota` |
| `devocional/src/ui/view.ts` | Interface `View` |
| `devocional/src/ui/backup-ui.ts` | Exportar (Filesystem + Share / download) e restaurar (input de arquivo) |
| `devocional/src/core/state.ts` | Estado global, pub/sub, persistência e ações |
| `devocional/src/core/storage.ts` | Interface `KeyValueStore`, `PreferencesStore`, `MemoryStore`, nomes das chaves |
| `devocional/src/core/reading.ts` | Tipos de público/registro, `statusDoDia`, `marcarLido`, `calcularSequencia`, `ultimosDias`, rótulos de status |
| `devocional/src/core/dates.ts` | Datas locais, `mmdd`, bissexto, meses e dias em pt-BR, contagem regressiva |
| `devocional/src/core/content.ts` | Carregamento por público, sanitização, `paragrafos`, `citar` |
| `devocional/src/core/textsize.ts` | Níveis de tamanho do texto e `aplicarEscala` (`--read-scale`) |
| `devocional/src/core/backup.ts` | Montar e validar backup |
| `devocional/src/core/daywatch.ts` | Detectar a virada do dia |
| `devocional/src/data/*.json` | Conteúdo dos devocionais |
| `devocional/conteudo/*.txt` | Fonte editável do conteúdo |
| `devocional/scripts/parser.mjs`, `importar.mjs` | Importador |
| `devocional/tests/*.test.ts` | Testes unitários |
| `devocional/vite.config.ts` | Build (`base: './'`, `__APP_VERSION__`) e config de testes |
| `devocional/capacitor.config.ts` | `appId`, `appName`, cor da splash e do fundo Android, `SystemBars` |
| `devocional/android/app/build.gradle` | `applicationId`, `versionCode`, `versionName` |
| `devocional/android/variables.gradle` | Versões de SDK Android |
| `devocional/android/app/src/main/AndroidManifest.xml` | Activity, tema nativo, permissões |
| `devocional/android/app/src/main/res/` | Ícone do app (`mipmap-*`), splash (`drawable*/splash.png`), cores e estilos nativos (`values/`) |
| `CLAUDE.md` (raiz) | Regras do projeto: gerar e enviar o APK a cada mudança, passos de build, certificado esperado |
| `devocional/README.md` | Como rodar, importar conteúdo e gerar APK |

---

## 10. Recomendações técnicas para a reformulação visual

1. **Manter a arquitetura** (TypeScript puro + template strings + um CSS de tokens).
   - Ela é pequena (~3.300 linhas no total), rápida, testada e sem dependências de UI.
   - Trocar de framework só para o redesign aumentaria o risco sem ganho claro.
   - Se o redesign exigir muita interatividade nova (ex.: telas de favoritos e categorias), avaliar algo leve (Lit ou Preact) **depois**, tela a tela.
2. **Estruturar o design system em camadas, em arquivos separados:**
   - `src/styles/tokens.css`:
     - **primitivos:** paleta bruta, escala de espaçamento (ex.: 4, 8, 12, 16, 20, 24, 32), escala tipográfica, raios, sombras, durações e curvas;
     - **semânticos:** `--bg`, `--surface`, `--text-*`, `--accent`, `--status-*` etc., por tema.
   - `src/styles/base.css`: reset, tipografia base, foco, reduced-motion.
   - `src/styles/components/*.css`: `button`, `card`, `tag`, `segmented` (unificando `.pills`, `.segmented` e `.size-ctl`), `status-square`, `empty-state`, `nav`, `drawer`, `balloon`, `toast`, `dialog`.
   - `src/styles/screens/*.css`: `home`, `reader`, `history`.
   - Substituir todos os valores literais (cores fixas, `999px`, tamanhos em px) por tokens. Manter os nomes de token semânticos que já existem, para não quebrar o que funciona.
3. **Componentes de markup em TS** (`src/ui/components/`), com funções que retornam string: `Button`, `IconButton`, `Card`, `Tag`, `FavButton`, `EmptyState`, `StatusSquare`, `Segmented`.
   - Isso elimina as duplicações citadas no item 4.
   - Garante que os `data-*` e `aria-*` saiam sempre iguais.
4. **Acessibilidade e público idoso como requisito do redesign:**
   - texto pequeno com contraste ≥ 4,5:1;
   - status da jornada e do histórico com **forma ou ícone além da cor** (ex.: ✓ no prazo, ✓ esmaecido no atraso, vazio no não lido);
   - distinguir "sem conteúdo" de "não lido";
   - rótulos de texto na barra inferior;
   - considerar `rem` + uma escala global (estender `--read-scale` ou criar `--ui-scale`) para o tamanho valer no app todo;
   - verificar em aparelho se a fonte do sistema Android é respeitada.
5. **Unificar as cores de marca fora do CSS:** `theme-color` (`index.html`), `capacitor.config.ts` e `android/app/src/main/res/values/` (cores, splash, ícone). Idealmente derivadas dos mesmos tokens (ex.: um `tokens.json` que gera o CSS e o `capacitor.config.ts`). Aproveitar para criar ícone e splash próprios, com variante escura.
6. **Preservar os contratos do item 8.6:**
   - ganchos `data-*`, classes alternadas por JS, `--read-scale`, `data-theme`;
   - chaves e formatos de persistência, formato do conteúdo, rotas, `applicationId` e assinatura.
7. **Rede de segurança antes de mexer no visual:**
   - manter os 40 testes unitários verdes;
   - adicionar **regressão visual com Playwright**, com o relógio fixo (ex.: 10/09) e dados semeados. Capturas de cada tela em:
     - temas claro e escuro;
     - larguras 360, 390 e 430;
     - tamanhos de texto 100% e 170%;
     - estados vazio, lido e não lido.
   - A verificação manual feita até aqui já usava esse método. Basta formalizá-lo em `devocional/tests/visual/`.
8. **Migrar de forma incremental e sempre entregável:**
   1. tokens e base;
   2. componentes compartilhados;
   3. Home;
   4. Leitura;
   5. Histórico;
   6. Menu, barra e feedback.

   Cada etapa sobe a versão, gera o APK e o envia, conforme a regra do `CLAUDE.md`. O certificado deve continuar o mesmo, então resolver antes a guarda da chave de assinatura (item 8.3.1).
9. **Novas telas** (favoritos, categorias, configurações), se forem aprovadas na reformulação:
   - seguir o padrão `View` existente;
   - adicionar rotas em `src/ui/router.ts`;
   - ligar ao `switch` de `src/main.ts`.

   Os dados necessários já existem: `state.favoritos` e `categoria` em cada devocional. Não é preciso mudar o formato salvo.
