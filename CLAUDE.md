# Instruções do projeto

O app Devocional fica em `devocional/` (Vite + TypeScript + Capacitor, Android). A raiz do repo tem um site estático antigo sobre Gestalt: não mexer nele.

Converse com o usuário em português do Brasil.

## Regra: toda mudança termina com o APK enviado

Ao fim de **qualquer** mudança no app (código ou conteúdo), gere o APK atualizado e envie ao usuário com `SendUserFile`. Passos:

1. `cd devocional && npx vitest run` — os testes precisam passar.
2. Suba a versão: `version` em `package.json` **e** `versionCode` (+1) / `versionName` em `android/app/build.gradle`.
3. `npm run build`
4. `npx -y -p node@24 node node_modules/@capacitor/cli/bin/capacitor sync android` (a CLI do Capacitor 9 exige Node 24).
5. `cd android && ./gradlew assembleDebug` (precisa do Android SDK; `android/local.properties` com `sdk.dir=...`).
6. Confira a assinatura com `apksigner verify --print-certs`: o SHA-256 do certificado precisa ser
   `32cce469461097c0a0667fc98fcff1b066164c4ae697f20b370a7d730fb9e7cb`. Com outro certificado, o APK **não instala por cima**
   do que o usuário já tem. Avise antes de enviar.
7. Copie para o scratchpad como `Devocional-<versão>.apk`, envie e faça commit e push.

## Editor (`editor/`)

App separado (Devocional Editor, `app.pessoal.devocional.editor`) que lê fotos com o Claude e gera o pacote que o app
principal importa. Mudou o editor? Mesmos passos acima dentro de `editor/` (testes, versão em `package.json` e
`android/app/build.gradle`, build, sync com Node 24, `assembleDebug`, mesmo certificado) e envie `Devocional-Editor-<versão>.apk`.
Se mexer em `devocional/src/core/formato.ts`, `pacote.ts` ou `online.ts`, rode os testes dos dois projetos.

## Conteúdo novo

Quando o usuário colar devocionais: coloque em `devocional/conteudo/<publico>.txt` no formato `=== MM-DD ===` (ver `devocional/README.md`),
rode `npm run importar` e siga a regra acima. Se faltar categoria, escolha uma coerente e diga qual escolheu.
