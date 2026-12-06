#!/usr/bin/env node
// Uso: node scripts/biblia.mjs caminho/para/por-blivre.usfx.xml
//
// Gera src/data/biblia/index.json (lista de livros) e src/data/biblia/livros/<ID>.json (texto).
// Fonte usada no app: Bíblia Livre (BLIVRE), © 2018 Diego Santos, Mario Sérgio e Marco Teles,
// licença CC BY 3.0 BR — https://sites.google.com/site/biblialivre/
// Arquivo USFX: https://github.com/seven1m/open-bibles (por-blivre.usfx.xml, exportado do eBible.org).
// Alteração em relação ao original: notas de rodapé não são incluídas.
import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { parseUSFX } from './biblia-parser.mjs';

const arquivo = process.argv[2];
if (!arquivo) {
  console.error('Uso: node scripts/biblia.mjs <arquivo.usfx.xml>');
  process.exit(1);
}
const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const saida = join(raiz, 'src', 'data', 'biblia');
const { livros, textos, avisos } = parseUSFX(readFileSync(arquivo, 'utf8'));

rmSync(join(saida, 'livros'), { recursive: true, force: true });
mkdirSync(join(saida, 'livros'), { recursive: true });
writeFileSync(join(saida, 'index.json'), JSON.stringify(livros) + '\n');
for (const [id, dados] of Object.entries(textos)) {
  writeFileSync(join(saida, 'livros', `${id}.json`), JSON.stringify(dados) + '\n');
}
const nVersos = Object.values(textos).reduce((s, l) => s + l.caps.reduce((a, c) => a + c.filter(Boolean).length, 0), 0);
const nCaps = livros.reduce((s, l) => s + l.caps, 0);
console.log(`${livros.length} livros, ${nCaps} capítulos, ${nVersos} versículos.`);
if (avisos.length) {
  console.log(`Avisos (${avisos.length}):`);
  avisos.slice(0, 30).forEach((a) => console.log('  ⚠ ' + a));
}
