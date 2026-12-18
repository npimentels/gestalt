# Devocional

App pessoal de leitura diária de devocionais. Vite + TypeScript (sem framework de UI) + Capacitor (Android).
Devocionais e Bíblia 100% offline: sem login, sem backend. A fonte de leitura (Noto Serif) vem embutida no app; os textos de leitura (devocional, lição e Bíblia) usam 19 px, entrelinha 1,9, alinhamento à esquerda sem quebra automática de palavras, e "SENHOR" da Bíblia em versalete.
A única parte que usa a rede é a **Escola Sabatina** (ver abaixo), e ela também funciona offline depois do primeiro download.

## Rodar no navegador

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # testes (Vitest)
npm run build      # gera dist/
```

## Adicionar devocionais

1. Edite `conteudo/adulto.txt`, `conteudo/jovem.txt` ou `conteudo/mulher.txt`:

   ```
   === 09-11 ===
   categoria: Fé
   titulo: Título do dia
   versiculo: Texto do versículo, sem a referência.
   referencia: Provérbios 3:5
   texto:
   Primeiro parágrafo (pode ter "aspas" à vontade).

   Segundo parágrafo, separado por uma linha em branco.
   ```

   - A chave é `MM-DD`, sem ano. `02-29` só aparece em anos bissextos.
   - Dentro de qualquer arquivo, `### JOVEM` ou `### MULHER` muda o público dos blocos seguintes.
   - Blocos com "COLE AQUI", campos faltando ou datas inválidas são ignorados, com aviso.
2. Rode `npm run importar`. Os JSONs em `src/data/` são **mesclados**: a mesma data é sobrescrita e o resto fica como está.
3. Rode `npm run android` para levar o conteúdo novo ao app (veja abaixo).

Sem computador: o app **Devocional Editor** (`../editor`) lê fotos das páginas com o Claude, deixa revisar
e salva um `devocionais-AAAA-MM-DD.json`. No app, *Menu › Importar devocionais* abre esse arquivo. Os
importados ficam guardados no aparelho (chave `devocionais_importados`), valem por cima dos embutidos no
mesmo dia e entram no backup.

**Online:** com um token do GitHub (só permissão "gist"), o editor **publica** num Gist secreto da conta
(um arquivo `devocionais-<publico>-<MM>.json` por público e mês, cada um um pacote). O app se conecta pelo botão
*Conectar o app Devocional* do editor (link `devocional://conectar?gist=<id>`) ou importando uma vez um arquivo do
editor (o pacote leva o id do Gist). Depois, ao abrir ou voltar ao app (no máximo a cada 10 min, com ETag) e em
*Menu › Atualizar devocionais*, ele baixa e junta os novos (`src/core/sincronia.ts`, chave `devocionais_online`).
Sem internet nada muda. É a única coisa que o app busca na rede.

## Bíblia

O app traz a **Bíblia Livre (BLIVRE)** completa (66 livros), © 2018 Diego Santos, Mario Sérgio e Marco Teles,
licença [CC BY 3.0 BR](https://creativecommons.org/licenses/by/3.0/br/). As notas de rodapé não são incluídas.
O texto fica em `src/data/biblia/` (`index.json` com a lista de livros e um JSON por livro, carregado sob demanda).

Para regenerar a partir do arquivo USFX (`por-blivre.usfx.xml`, do repositório
[seven1m/open-bibles](https://github.com/seven1m/open-bibles)):

```bash
node scripts/biblia.mjs caminho/para/por-blivre.usfx.xml
```

Na Bíblia, toque em um ou mais versículos para grifar (amarelo, verde, azul ou rosa), remover o grifo ou copiar.
Os grifos ficam em "Meus grifos" e entram no backup.

A tela inicial mostra o **versículo do dia** (rodízio diário da lista em `src/core/versiculo-dia.ts`;
para trocar ou incluir versículos, edite a lista — os testes conferem se cada um existe no texto) e
**Continue na Bíblia**, com o versículo em que a leitura parou (o primeiro visível na tela ao rolar).
Um capítulo aberto por esses cards volta para a tela inicial (mesmo depois de avançar capítulos).

A tela inicial é dividida em seções com título (ícone amarelo, nome e um detalhe à direita):
**Devocional de hoje** (Adulto/Jovem), **Escola Sabatina** (Lição N), **Bíblia** (versículo do dia e onde a
leitura parou) e **Sua jornada**. O detalhe da lição vem do card da lição quando ele termina de carregar.
No topo, ao lado do foguinho, um botão troca o tema (lua no claro, sol no escuro); o modo *Auto* fica no menu.
A barra de baixo acompanha o tema (clara no claro, escura no escuro); a aba aberta se alarga numa pílula com o nome da
tela e o ícone se enche (ícones em `src/ui/nav-icones.ts`).

A aba **Devocionais** (ícone de nascer do sol, `src/ui/devocionais.ts`) mostra o devocional de hoje, o progresso
do mês ("12 de 16 dias lidos") e a lista do mês atual, de hoje até o dia 1º, em três abas: *Este mês*, *Favoritos*
e *Anotações* (devocionais com grifos ou comentários). Só o mês atual fica acessível; no dia 1º a lista recomeça.

**Limpeza dos meses passados** (`src/core/janela.ts`): o aparelho guarda só os devocionais importados do mês atual
e dos 3 seguintes. Ao abrir o app e quando o mês vira, os de meses que passaram são apagados, junto com os grifos e
comentários feitos neles (que, sem o texto, apareceriam no mesmo dia do ano seguinte). Leituras (foguinho e
jornada) e favoritos ficam. Importação e sincronização online também só trazem os meses dessa janela; quando o mês
vira, a sincronização baixa tudo de novo para pegar o mês que entrou na janela. Os textos continuam no editor e no Gist.

**Devocionais da CPB** (`src/core/cpb.ts`, `src/core/cpb-sync.ts`): com internet, o app baixa sozinho os
devocionais do site da Casa Publicadora Brasileira (mais.cpb.com.br): *Devocional Diário* para Adulto e
*Devocional Jovem* para Jovem, com o nome do livro do ano como categoria. O site não tem API para isso, então o app
lê as páginas HTML (classes fixas do tema: `titleMeditacao`, `versoBiblico`, `conteudoMeditacao`...) com HTTP
nativo do Capacitor (o site não libera CORS). A cada abertura (no máximo a cada 10 minutos) ele:

1. abre a página de listagem, que aponta para o post de hoje, e guarda o devocional de hoje na hora;
2. uma vez por dia, completa os dias do mês que faltam pela página do ano (só os já liberados);
3. uma vez por dia, tenta os próximos ids de post para pegar amanhã/depois de amanhã já publicados.

Cada página só é aceita se o dia, o dia da semana e o livro conferem com o esperado. O que vem do editor tem
prioridade sobre a CPB no mesmo dia (camadas: embutido < CPB < editor). Os textos ficam em `devocionais_cpb` e o
controle em `cpb_meta`, e seguem a mesma limpeza de meses. Erros (sem internet, site fora do ar, formato mudado)
não apagam nada: o app guarda o que já conseguiu e tenta de novo depois. No menu, *Devocionais da CPB* mostra o
livro, quando conferiu e permite buscar na hora. Os textos são da CPB (todos os direitos reservados): uso pessoal.

O certificado do site da CPB vem da raiz *GlobalSign Root R46*, que o Android 13 e anteriores não trazem: sem ela a
conexão era recusada. O app leva essa raiz (e a E46) em `android/app/src/main/res/raw/` e só a usa para `cpb.com.br`
(`res/xml/network_security_config.xml`). Falhas são explicadas pelo motivo real (`motivoDaFalha`): só falta de rede
aparece como "sem internet"; certificado recusado, demora do site e outros erros têm mensagem própria, mostrada no
card de hoje e ao tocar em *Devocionais da CPB*.

## Android (APK)

Requisitos: **Node 24+** (a CLI do Capacitor 9 exige) e Android Studio (que já traz SDK e JDK).

```bash
npm run android            # build + npx cap sync android
npx cap open android       # abre no Android Studio
```

- **No celular, via cabo:** ative "Depuração USB" nas opções de desenvolvedor, conecte o aparelho e clique em ▶ Run no Android Studio.
  Ou use `npx cap run android`.
- **APK para instalar:** no Android Studio, *Build → Build App Bundle(s) / APK(s) → Build APK(s)*.
  Ou, no terminal: `cd android && ./gradlew assembleDebug`. O arquivo sai em
  `android/app/build/outputs/apk/debug/app-debug.apk`. Copie para o celular e instale
  (é preciso permitir "instalar apps de fontes desconhecidas").

## Estrutura

```
conteudo/          textos simples (entrada do importador)
scripts/           parser.mjs (puro, testado) e importar.mjs (CLI)
src/data/          adulto.json, jovem.json, mulher.json (chave "MM-DD")
src/data/biblia/   Bíblia Livre: index.json + livros/<ID>.json
src/core/          licao.ts (Escola Sabatina: leitura da API, versículos, estudos) e licao-fonte.ts (download e cache),
                   formato e pacote (compartilhados com o editor), datas, storage, leitura/sequência, conteúdo, Bíblia/grifos, backup, estado, virada do dia
src/ui/            telas (home, reader, history, biblia/, licao/), menu, nav, balões/toast/diálogo, ícones
src/styles/        main.css (variáveis de tema claro/escuro)
tests/             Vitest
android/           projeto nativo gerado pelo Capacitor
```

## Dados

Ficam no `@capacitor/preferences`, nas chaves `leituras`, `favoritos`, `audience`, `tema`, `tamanho_texto`,
`grifos`, `biblia_pos` (`{ livro, cap, verso, em }`), `devocionais_importados`, `licao_edicao` (`adultos`/`jovens`)
`licao_estudos` (`{ "trimestre/lição/dia": { data, em } }`) `licao_anotacoes` (grifos e comentários na lição, por dia), `devocional_anotacoes` (idem nos devocionais,
por `público/MM-DD`) e `biblia_notas` (comentários em versículos)
(a interface está em `src/core/storage.ts`). A sequência nunca é salva: é calculada ao abrir o app.
No menu, *Exportar histórico* gera `devocional-backup-AAAA-MM-DD.json`; *Restaurar backup* valida o arquivo
e pede confirmação antes de substituir os dados.

## Escola Sabatina

A aba **Lição** (e o card na tela inicial) mostra a Lição da Escola Sabatina, Adultos ou Jovens, vinda da API pública
`https://sabbath-school.adventech.io/api/v2/pt/`. Quando há internet, o app baixa o trimestre atual inteiro
(textos e capas reduzidas) para o IndexedDB (banco `licoes`) e daí em diante lê sem rede, atualizando em segundo plano.
Trimestres antigos são baixados quando abertos. As referências bíblicas da lição abrem o texto da Bíblia Livre do app.

Marcar o estudo do dia conta para a sequência (o foguinho), do mesmo jeito que o devocional: um dos dois acende o dia,
os dois juntos fazem um "dia completo". Os estudos entram no backup.

Tocar numa imagem da lição (como a do domingo na edição dos Jovens) abre ela ampliada: a foto cresce do lugar dela,
amplia com dois dedos ou dois toques, anda com o dedo quando ampliada e volta ao lugar ao tocar fora, no X, no voltar
do Android ou puxando para baixo (`src/ui/foto.ts`).

Os painéis que sobem de baixo (como o dos versículos citados na lição) acompanham o dedo: puxe para baixo para fechar
(ou dê um peteleco); soltando antes, ele volta com uma molinha. O código fica em `src/ui/folha.ts`.

No estudo do dia e no devocional dá para grifar tocando numa frase (como um versículo na Bíblia; vários toques
somam frases) ou pressionando e arrastando um trecho livre, comentar cada grifo e escrever uma anotação livre
("Minhas anotações", no fim do texto; os grifos ficam só no próprio texto, sem lista repetida no fim). Grifar um trecho
com outra cor por cima troca a cor só daquele pedaço; trechos vizinhos (como o fim de um parágrafo e o começo do
seguinte) nunca se juntam. Na Bíblia, o painel do versículo também tem "Comentar"; os comentários
aparecem como um balãozinho depois do versículo e em "Meus grifos". O grifo guarda a posição e o próprio trecho, então sobrevive a pequenas
correções no texto. Grifos, anotações e comentários também entram no backup.

Na Bíblia e na lição, os botões nas laterais da tela passam para o capítulo/dia anterior ou seguinte
(na lição, atravessando para a lição vizinha do trimestre).
