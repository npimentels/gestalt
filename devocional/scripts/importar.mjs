#!/usr/bin/env node
// Uso: npm run importar
// Lê conteudo/{adulto,jovem,mulher}.txt e mescla em src/data/{adulto,jovem,mulher}.json.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, relative } from 'node:path';
import { parseConteudo, mesclar, PUBLICOS } from './parser.mjs';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const pastaTxt = join(raiz, 'conteudo');
const pastaJson = join(raiz, 'src', 'data');

const novos = { adulto: {}, jovem: {}, mulher: {} };
const avisos = [];
let arquivosLidos = 0;

for (const publico of PUBLICOS) {
  const arq = join(pastaTxt, `${publico}.txt`);
  if (!existsSync(arq)) {
    avisos.push(`${relative(raiz, arq)} não encontrado — pulado.`);
    continue;
  }
  arquivosLidos++;
  const r = parseConteudo(readFileSync(arq, 'utf8'), publico, relative(raiz, arq));
  avisos.push(...r.avisos);
  for (const p of PUBLICOS) Object.assign(novos[p], r.dados[p]);
}

console.log(`\nImportador de devocionais — ${arquivosLidos} arquivo(s) lido(s)\n`);

let total = 0;
for (const publico of PUBLICOS) {
  const arqJson = join(pastaJson, `${publico}.json`);
  let existente = {};
  if (existsSync(arqJson)) {
    try {
      existente = JSON.parse(readFileSync(arqJson, 'utf8') || '{}');
    } catch {
      avisos.push(`${relative(raiz, arqJson)} estava inválido e será recriado.`);
    }
  }
  const qtd = Object.keys(novos[publico]).length;
  const sobrescritos = Object.keys(novos[publico]).filter((k) => k in existente).length;
  const final = mesclar(existente, novos[publico]);
  writeFileSync(arqJson, JSON.stringify(final, null, 2) + '\n', 'utf8');
  total += qtd;
  console.log(
    `  ${publico.padEnd(7)} ${String(qtd).padStart(3)} dia(s) importado(s)` +
      (sobrescritos ? ` (${sobrescritos} atualizado(s))` : '') +
      ` — total no JSON: ${Object.keys(final).length}`,
  );
}

if (avisos.length) {
  console.log(`\n  Avisos (${avisos.length}):`);
  for (const a of avisos) console.log(`   ⚠ ${a}`);
}
console.log(`\n  ✔ ${total} dia(s) importado(s) no total.\n`);
