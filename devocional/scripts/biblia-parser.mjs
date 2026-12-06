// Converte um arquivo USFX (formato do eBible.org) em dados da Bíblia para o app.
// Funções puras, sem I/O.

const NT = new Set([
  'MAT', 'MRK', 'LUK', 'JHN', 'ACT', 'ROM', '1CO', '2CO', 'GAL', 'EPH', 'PHP', 'COL', '1TH', '2TH',
  '1TI', '2TI', 'TIT', 'PHM', 'HEB', 'JAS', '1PE', '2PE', '1JN', '2JN', '3JN', 'JUD', 'REV',
]);

const limpar = (s) =>
  s
    .replace(/<[^>]+>/g, '')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();

/**
 * @param {string} xml conteúdo USFX
 * @returns {{ livros: Array<{id:string,nome:string,abrev:string,t:'AT'|'NT',caps:number}>,
 *            textos: Record<string,{caps:string[][],titulos:Record<string,string>}>,
 *            avisos: string[] }}
 */
export function parseUSFX(xml) {
  const livros = [];
  const textos = {};
  const avisos = [];
  // notas de rodapé saem inteiras (com o conteúdo)
  const semNotas = xml.replace(/<f\b[^>]*>[\s\S]*?<\/f>/g, '').replace(/<x\b[^>]*>[\s\S]*?<\/x>/g, '');

  const reLivro = /<book id="([A-Z0-9]{3})">([\s\S]*?)<\/book>/g;
  let m;
  while ((m = reLivro.exec(semNotas))) {
    const [, id, corpo] = m;
    const nome = limpar((/<h>([\s\S]*?)<\/h>/.exec(corpo) || [])[1] || id);
    const abrev = limpar((/<toc level="3">([\s\S]*?)<\/toc>/.exec(corpo) || [])[1] || nome);

    const caps = [];
    const titulos = {};
    const partes = corpo.split(/<c id="(\d+)"\s*\/>/);
    // partes: [antes, num1, texto1, num2, texto2, ...]
    for (let i = 1; i < partes.length; i += 2) {
      const numCap = Number(partes[i]);
      const txt = partes[i + 1];
      if (numCap !== caps.length + 1) avisos.push(`${id}: capítulo ${numCap} fora de ordem`);

      const d = /<d\b[^>]*>([\s\S]*?)<\/d>/.exec(txt);
      if (d) titulos[String(numCap)] = limpar(d[1]);

      const versos = [];
      const reV = /<v id="(\d+)"[^>]*\/>([\s\S]*?)(?=<ve\s*\/>|<v id=|$)/g;
      let v;
      while ((v = reV.exec(txt))) {
        const n = Number(v[1]);
        const texto = limpar(v[2]);
        if (n !== versos.length + 1) {
          avisos.push(`${id} ${numCap}:${n} — numeração não contínua (esperado ${versos.length + 1})`);
          while (versos.length < n - 1) versos.push('');
        }
        versos[n - 1] = texto;
      }
      caps.push(versos);
    }
    livros.push({ id, nome, abrev, t: NT.has(id) ? 'NT' : 'AT', caps: caps.length });
    textos[id] = { caps, titulos };
  }
  return { livros, textos, avisos };
}
