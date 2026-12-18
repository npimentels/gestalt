/**
 * Grifos e comentários em texto corrido: lição da Escola Sabatina e devocionais.
 *
 * Um grifo é um trecho do texto do dia, guardado pela posição (em caracteres) no texto corrido do estudo
 * e pelo próprio trecho. Se o texto da lição mudar um pouco (a editora corrige algo), o trecho é procurado
 * de novo; se não existir mais, o grifo some da tela mas continua guardado (e aparece na lista de anotações).
 */
import { CORES_GRIFO, type CorGrifo } from './biblia';

export const NOTA_MAX = 4000;
const TRECHO_MAX = 6000;
const MARCAS_MAX = 300;

export interface MarcaLicao {
  id: string;
  ini: number;
  fim: number;
  /** o trecho grifado, para reencontrá-lo */
  texto: string;
  cor: CorGrifo;
  /** comentário do usuário sobre o trecho */
  nota?: string;
  em: number;
}

export interface AnotacoesDia {
  marcas: MarcaLicao[];
  /** anotação livre do dia */
  nota?: string;
  em: number;
}

/** Chave → anotações. Lição: "trimestre/lição/dia" (a mesma dos estudos). Devocional: "público/MM-DD". */
export type AnotacoesLicao = Record<string, AnotacoesDia>;

export const CHAVE_LICAO = /^[\w-]{1,40}\/[\w-]{1,40}\/[\w-]{1,40}$/;
export const CHAVE_DEVOCIONAL = /^[a-z]{1,20}\/\d{2}-\d{2}$/;

const limparNota = (s: unknown): string | undefined => {
  if (typeof s !== 'string') return undefined;
  const t = s.replace(/\r\n?/g, '\n').trim().slice(0, NOTA_MAX);
  return t || undefined;
};

const numOk = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);

function marcaValida(m: unknown): MarcaLicao | null {
  if (!m || typeof m !== 'object') return null;
  const o = m as Record<string, unknown>;
  if (typeof o.id !== 'string' || !/^[\w-]{1,40}$/.test(o.id)) return null;
  if (!Number.isInteger(o.ini) || !Number.isInteger(o.fim)) return null;
  const ini = o.ini as number;
  const fim = o.fim as number;
  if (ini < 0 || fim <= ini) return null;
  if (typeof o.texto !== 'string' || !o.texto.trim() || o.texto.length > TRECHO_MAX) return null;
  if (!CORES_GRIFO.includes(o.cor as CorGrifo) || !numOk(o.em)) return null;
  const nota = limparNota(o.nota);
  return { id: o.id, ini, fim, texto: o.texto, cor: o.cor as CorGrifo, ...(nota ? { nota } : {}), em: o.em };
}

/** Filtra o que veio do armazenamento ou de um backup (descarta o que estiver estragado). */
export function anotacoesValidas(x: unknown, chave: RegExp = CHAVE_LICAO): AnotacoesLicao {
  const r: AnotacoesLicao = {};
  if (!x || typeof x !== 'object' || Array.isArray(x)) return r;
  for (const [k, v] of Object.entries(x as Record<string, unknown>)) {
    if (!chave.test(k) || !v || typeof v !== 'object') continue;
    const o = v as Record<string, unknown>;
    const marcas = (Array.isArray(o.marcas) ? o.marcas : [])
      .map(marcaValida)
      .filter((m): m is MarcaLicao => !!m)
      .slice(0, MARCAS_MAX);
    const nota = limparNota(o.nota);
    if (!marcas.length && !nota) continue;
    r[k] = { marcas: ordenar(marcas), ...(nota ? { nota } : {}), em: numOk(o.em) ? o.em : 0 };
  }
  return r;
}

const ordenar = (ms: MarcaLicao[]) => [...ms].sort((a, b) => a.ini - b.ini || a.fim - b.fim);

const LETRA = /[\p{L}\p{N}\p{M}]/u;

/**
 * Tira espaços das pontas da seleção e completa palavras cortadas ao meio
 * ("ão mencionadas" → "são mencionadas"). Devolve null se não sobrar nada.
 */
export function ajustarSelecao(texto: string, ini: number, fim: number): { ini: number; fim: number } | null {
  ini = Math.max(0, Math.min(ini, texto.length));
  fim = Math.max(0, Math.min(fim, texto.length));
  if (fim < ini) [ini, fim] = [fim, ini];
  while (ini < fim && /\s/.test(texto[ini])) ini++;
  while (fim > ini && /\s/.test(texto[fim - 1])) fim--;
  if (fim <= ini) return null;
  while (ini > 0 && LETRA.test(texto[ini - 1]) && LETRA.test(texto[ini])) ini--;
  while (fim < texto.length && LETRA.test(texto[fim]) && LETRA.test(texto[fim - 1])) fim++;
  return { ini, fim };
}

let seq = 0;
export const novoIdMarca = (agora = Date.now()) => `${agora.toString(36)}${(seq++ % 1296).toString(36).padStart(2, '0')}`;

/** Pedaço [ini, fim) de um grifo antigo sem os espaços das pontas, ou null se não sobrar texto. */
function pedaco(texto: string, m: MarcaLicao, ini: number, fim: number, id: string, comNota: boolean): MarcaLicao | null {
  while (ini < fim && /\s/.test(texto[ini])) ini++;
  while (fim > ini && /\s/.test(texto[fim - 1])) fim--;
  if (fim <= ini || !LETRA.test(texto.slice(ini, fim))) return null;
  const { nota, ...resto } = m;
  return { ...resto, id, ini, fim, texto: texto.slice(ini, fim), ...(comNota && nota ? { nota } : {}) };
}

/**
 * Grifa [ini, fim) no texto do dia.
 * - Grifo da mesma cor que se sobrepõe ao novo é juntado a ele (o trecho vira a união; comentários somados).
 * - Grifo de outra cor perde só a parte que o novo cobre: o resto continua com a cor dele (se o novo cair no
 *   meio, ele vira dois pedaços). Se o novo cobrir o antigo inteiro, o comentário do antigo passa para o novo.
 * - Grifos que só encostam no novo (ex.: fim de um parágrafo e começo do seguinte) ficam separados.
 */
export function grifarTrecho(
  dia: AnotacoesDia | undefined,
  texto: string,
  ini: number,
  fim: number,
  cor: CorGrifo,
  agora = Date.now(),
  id = novoIdMarca(agora),
): AnotacoesDia | undefined {
  const sel = ajustarSelecao(texto, ini, fim);
  const atual = dia ?? { marcas: [], em: agora };
  if (!sel) return dia;
  let { ini: a, fim: b } = sel;
  const notas: string[] = [];
  const ficam: MarcaLicao[] = [];
  let herdado: string | undefined;
  // 1º: junta os da mesma cor que se sobrepõem (o trecho cresce, e pode alcançar outros)
  let resto = atual.marcas;
  for (let mudou = true; mudou; ) {
    mudou = false;
    const prox: MarcaLicao[] = [];
    for (const m of resto) {
      if (m.cor === cor && m.ini < b && m.fim > a) {
        a = Math.min(a, m.ini);
        b = Math.max(b, m.fim);
        if (m.nota) notas.push(m.nota);
        herdado ??= m.id; // continua sendo "o mesmo" grifo
        mudou = true;
      } else prox.push(m);
    }
    resto = prox;
  }
  // 2º: os de outra cor perdem só a parte coberta pelo novo
  for (const m of resto) {
    if (!(m.ini < b && m.fim > a)) {
      ficam.push(m);
      continue;
    }
    const esq = m.ini < a ? pedaco(texto, m, m.ini, a, m.id, true) : null;
    const dir = m.fim > b ? pedaco(texto, m, b, m.fim, esq ? novoIdMarca(agora) : m.id, !esq) : null;
    if (esq) ficam.push(esq);
    if (dir) ficam.push(dir);
    if (!esq && !dir && m.nota) notas.push(m.nota);
  }
  const nota = limparNota(notas.join('\n\n'));
  const nova: MarcaLicao = { id: herdado ?? id, ini: a, fim: b, texto: texto.slice(a, b), cor, ...(nota ? { nota } : {}), em: agora };
  return { ...atual, marcas: ordenar([...ficam, nova]).slice(0, MARCAS_MAX), em: agora };
}

function trocarMarca(dia: AnotacoesDia, id: string, f: (m: MarcaLicao) => MarcaLicao | null, agora: number): AnotacoesDia | undefined {
  const marcas = dia.marcas.flatMap((m) => {
    if (m.id !== id) return [m];
    const n = f(m);
    return n ? [n] : [];
  });
  return vazio({ ...dia, marcas, em: agora });
}

const vazio = (d: AnotacoesDia): AnotacoesDia | undefined => (d.marcas.length || d.nota ? d : undefined);

export const mudarCorMarca = (dia: AnotacoesDia, id: string, cor: CorGrifo, agora = Date.now()) =>
  trocarMarca(dia, id, (m) => ({ ...m, cor, em: agora }), agora);

export const removerMarca = (dia: AnotacoesDia, id: string, agora = Date.now()) => trocarMarca(dia, id, () => null, agora);

export function comentarMarca(dia: AnotacoesDia, id: string, nota: string, agora = Date.now()) {
  const n = limparNota(nota);
  return trocarMarca(
    dia,
    id,
    (m) => {
      const { nota: _velha, ...resto } = m;
      return { ...resto, ...(n ? { nota: n } : {}), em: agora };
    },
    agora,
  );
}

export function anotarDia(dia: AnotacoesDia | undefined, nota: string, agora = Date.now()): AnotacoesDia | undefined {
  const n = limparNota(nota);
  const base = dia ?? { marcas: [], em: agora };
  const { nota: _velha, ...resto } = base;
  return vazio({ ...resto, ...(n ? { nota: n } : {}), em: agora });
}

/**
 * Onde cada grifo está no texto atual. Confere o trecho na posição guardada; se não bater, procura o trecho
 * mais perto dela. Grifos cujo trecho não existe mais ficam de fora (mas não são apagados).
 */
export function localizarMarcas(marcas: MarcaLicao[], texto: string): MarcaLicao[] {
  const r: MarcaLicao[] = [];
  for (const m of marcas) {
    if (texto.slice(m.ini, m.fim) === m.texto) {
      r.push(m);
      continue;
    }
    let melhor = -1;
    for (let i = texto.indexOf(m.texto); i !== -1; i = texto.indexOf(m.texto, i + 1)) {
      if (melhor === -1 || Math.abs(i - m.ini) < Math.abs(melhor - m.ini)) melhor = i;
    }
    if (melhor !== -1) r.push({ ...m, ini: melhor, fim: melhor + m.texto.length });
  }
  // sem sobreposição na hora de pintar
  const ord = ordenar(r);
  const out: MarcaLicao[] = [];
  for (const m of ord) {
    const ult = out[out.length - 1];
    if (ult && m.ini < ult.fim) {
      if (m.fim > ult.fim) out.push({ ...m, ini: ult.fim });
    } else out.push(m);
  }
  return out;
}

/** Quantos grifos e comentários existem (para o backup e a lista). */
export function contarAnotacoes(a: AnotacoesLicao): { grifos: number; notas: number } {
  let grifos = 0;
  let notas = 0;
  for (const d of Object.values(a)) {
    grifos += d.marcas.length;
    notas += d.marcas.filter((m) => m.nota).length + (d.nota ? 1 : 0);
  }
  return { grifos, notas };
}

/**
 * A frase que contém `pos`, dentro do bloco [bIni, bFim) (um parágrafo, item de lista…).
 * A frase termina em . ! ? … (com aspas/parênteses de fechamento) seguido de espaço e de letra maiúscula,
 * aspas ou travessão; "4." (número de pergunta) não encerra frase.
 */
export function fraseEm(texto: string, pos: number, bIni = 0, bFim = texto.length): { ini: number; fim: number } | null {
  if (pos < bIni || pos >= bFim) return null;
  const fins: number[] = [];
  const re = /[.!?…]+["”’)»]*(?=\s+(?:["“‘(«—–-]?\p{Lu}|\d{1,3}\.\s))/gu;
  const bloco = texto.slice(bIni, bFim);
  for (let m = re.exec(bloco); m; m = re.exec(bloco)) {
    // "4. Leia…": número de pergunta no começo da frase não a encerra
    const antes = /(\d{1,3})$/.exec(bloco.slice(0, m.index));
    if (antes && m[0] === '.' && /(^|[.!?…]["”’)»]*\s+)$/.test(bloco.slice(0, antes.index))) continue;
    // abreviações: "Ap. 12", "Dr. Silva", "cf. Joel", "p. 3"
    if (m[0] === '.' && /(?:^|[\s(])(?:\p{Lu}\p{Ll}{0,2}|cf|ex|p|pp|v|vv|vs|cap|séc)$/u.test(bloco.slice(0, m.index))) continue;
    fins.push(bIni + m.index + m[0].length);
  }
  let ini = bIni;
  for (const f of fins) {
    if (f > pos) return ajustarSelecao(texto, ini, f);
    ini = f;
  }
  return ajustarSelecao(texto, ini, bFim);
}
