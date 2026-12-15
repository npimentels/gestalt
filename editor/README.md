# Devocional Editor

App Android para montar devocionais a partir de **fotos das páginas** e mandá-los para o app Devocional.

1. **Configurações**: cole sua chave da API da Anthropic (console.anthropic.com › API Keys). Ela fica só no aparelho.
2. **Adicionar fotos**: até 62 por vez (um mês com 2 páginas por dia). As fotos são ordenadas pela hora em que
   foram tiradas (nome da câmera `IMG_AAAAMMDD_HHMMSS`, senão a data do arquivo), reduzidas para no máximo
   2576 px / 3,7 MP e lidas pelo Claude (`claude-opus-5-5`, saída estruturada), 2 de cada vez.
3. A montagem segue a ordem das fotos: um devocional que continua na página seguinte é emendado (inclusive palavra
   hifenizada na virada); dia sem data é deduzido pela sequência, com aviso. Palavras incertas viram "dúvidas".
4. **Revisar**: cada devocional abre com a foto (toque para ampliar), as dúvidas e os campos. *Marcar como revisado*
   passa para o próximo.
5. **Enviar para o app**: gera `devocionais-AAAA-MM-DD.json` com os completos em `Documentos/Devocional`
   (ou pelo Compartilhar, se não der). No Devocional: *Menu › Importar devocionais*.

6. **Publicar online** (opcional): em Configurações, cole um token do GitHub (classic, só a caixa "gist").
   Aparece o botão *Publicar*: ele junta os completos ao que já está no Gist secreto e manda só os meses que mudaram.
   Na primeira vez, *Conectar* abre o app Devocional já ligado ao Gist; depois o app baixa sozinho.

A fila, os rascunhos e as fotos ficam salvos: fechar o app no meio não perde nada. Erros de chave, crédito ou
internet param a fila com o motivo; dá para *Tentar de novo* ou *Pular* uma foto.

## Desenvolvimento

```
npm install
npm run dev          # navegador
npx vitest run       # testes (montagem, ordem das fotos, exportação)
npm run build
npx -y -p node@24 node node_modules/@capacitor/cli/bin/capacitor sync android
cd android && ./gradlew assembleDebug
```

Usa o formato e a validação do app principal (`../devocional/src/core/formato.ts` e `pacote.ts`).

```
src/core/esquema.ts    schema (zod) da leitura e instruções para o modelo
src/core/ia.ts         chamada à API (refusal fallback ligado), erros em português, estimativa de custo
src/core/imagem.ts     redução e rotação das fotos
src/core/montagem.ts   transforma leituras em rascunhos (puro, testado)
src/core/github.ts     publicação no Gist (token, criar/atualizar, erros em português)
src/core/editor.ts     estado, fila (2 leituras simultâneas, montagem em ordem), exportação
src/core/armazem.ts    Preferences + fotos em arquivos
src/ui/                início, revisão, prévia, configurações, exportar, visor de foto
```
