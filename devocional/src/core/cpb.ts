/**
 * Leitura das páginas de devocionais do site da CPB (mais.cpb.com.br).
 * Módulo puro (sem rede, sem DOM): recebe o HTML e devolve dados, para dar para testar.
 *
 * O site é um WordPress cujo tipo "meditacao" não aparece na API, então lemos o HTML.
 * Cada devocional tem blocos com classes fixas:
 *   .diaSemanaMeditacao  "Quarta-feira"
 *   .diaMesMeditacao     "16 de dezembro"
 *   .titleMeditacao      título
 *   .versoBiblico        versículo + referência no fim ("… sejam pessoas maduras. 1 Coríntios 14:20")
 *   .conteudoMeditacao   parágrafos <p> (e às vezes um vídeo do YouTube, que ignoramos)
 *   a.link-meditacao     "/devocional-diario-ano" ou "/devocional-jovem-ano": diz de qual livro é
 */
import { DIAS_SEMANA, DIAS_SEMANA_CURTO, MESES, type ISODate } from './dates';
import type { Devocional } from './formato';

export const CPB_SITE = 'https://mais.cpb.com.br';

export type PublicoCpb = 'adulto' | 'jovem';

export interface FonteCpb {
  /** Página com o card "Ler Devocional" que aponta para o devocional do dia. */
  listagem: string;
  /** Página com todos os dias já liberados do ano. */
  ano: string;
  /** Marca do livro dentro da página de cada devocional (o link "Ler outras meditações"). */
  marca: string;
}

export const FONTES_CPB: Record<PublicoCpb, FonteCpb> = {
  adulto: { listagem: '/meditacoes-diarias/', ano: '/devocional-diario-ano/', marca: 'devocional-diario-ano' },
  jovem: { listagem: '/meditacao-jovem/', ano: '/devocional-jovem-ano/', marca: 'devocional-jovem-ano' },
};

export const urlDoPost = (id: number) => `${CPB_SITE}/?post_type=meditacao&p=${id}`;

const ENTIDADES: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', hellip: '…',
  lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', laquo: '«', raquo: '»',
};

/** Troca as entidades HTML (&#8220; &amp; &nbsp;…) pelos caracteres. */
export function decodificar(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === '#') {
      const n = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : m;
    }
    return ENTIDADES[e.toLowerCase()] ?? m;
  });
}

/** Texto puro de um pedaço de HTML (tags fora, entidades trocadas, espaços normalizados). */
export function textoDe(html: string): string {
  return decodificar(html.replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]*>/g, ''))
    .replace(/[\s ]+/g, ' ')
    .trim();
}

/** Conteúdo (HTML) do primeiro <div> cuja classe contém `classe`, respeitando divs aninhados. */
export function blocoDiv(html: string, classe: string): string | null {
  const abre = new RegExp(`<div\\b[^>]*class="[^"]*\\b${classe}\\b[^"]*"[^>]*>`, 'i').exec(html);
  if (!abre) return null;
  const ini = abre.index + abre[0].length;
  const tag = /<(\/?)div\b[^>]*>/gi;
  tag.lastIndex = ini;
  let nivel = 1;
  for (let m = tag.exec(html); m; m = tag.exec(html)) {
    nivel += m[1] ? -1 : 1;
    if (nivel === 0) return html.slice(ini, m.index);
  }
  return null;
}

const LETRA = 'A-Za-zÀ-ÖØ-öø-ÿ';
/** "Lucas 15:31, 32", "1 Tessalonicenses 5:16", "Cântico dos Cânticos 8:6, 7", "Mateus 22:37-40". */
const REFERENCIA = new RegExp(
  `\\s((?:[1-3]\\s?)?[A-ZÀ-Ö][${LETRA}]+(?:\\s(?:dos|das|de|da|do)\\s[A-ZÀ-Ö][${LETRA}]+)?\\s\\d+:\\d+(?:\\s*[-–,;]\\s*\\d+(?::\\d+)?)*(?:,?\\s*\\(?[A-Z]{2,5}\\)?)?)\\.?$`,
);

/** Separa "texto do versículo … Livro 1:2" em versículo e referência. */
export function separarVersiculo(s: string): { versiculo: string; referencia: string } {
  const t = s.trim();
  const m = REFERENCIA.exec(t);
  if (!m) return { versiculo: t, referencia: '—' };
  return { versiculo: t.slice(0, m.index).trim(), referencia: m[1].trim() };
}

/** "16 de dezembro" → "12-16". */
export function diaMesParaMMDD(s: string): string | null {
  const m = /^(\d{1,2})\s+de\s+([a-zç]+)$/i.exec(s.trim());
  if (!m) return null;
  const mes = MESES.indexOf(m[2].toLowerCase());
  const dia = Number(m[1]);
  if (mes < 0 || dia < 1 || dia > 31) return null;
  return `${String(mes + 1).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
}

/** Título só em maiúsculas ("CUIDADO") vira "Cuidado". */
function ajustarTitulo(t: string): string {
  if (/[a-zà-ÿ]/.test(t) || !/[A-ZÀ-Ö]/.test(t)) return t;
  const min = t.toLocaleLowerCase('pt-BR');
  return min.charAt(0).toLocaleUpperCase('pt-BR') + min.slice(1);
}

export interface PaginaCpb {
  /** "MM-DD" do devocional. */
  dia: string;
  /** "quarta-feira" (minúsculo), ou "" se a página não trouxer. */
  semana: string;
  titulo: string;
  versiculo: string;
  referencia: string;
  texto: string;
  /** Marca do livro ("devocional-diario-ano"…), ou null. */
  marca: string | null;
}

/** Lê a página de um devocional. Devolve null se não for uma página de devocional completa. */
export function lerPaginaCpb(html: string): PaginaCpb | null {
  const diaMes = blocoDiv(html, 'diaMesMeditacao');
  const dia = diaMes ? diaMesParaMMDD(textoDe(diaMes)) : null;
  const tituloHtml = blocoDiv(html, 'titleMeditacao');
  const versoHtml = blocoDiv(html, 'versoBiblico');
  const corpo = blocoDiv(html, 'conteudoMeditacao');
  if (!dia || !tituloHtml || !versoHtml || !corpo) return null;

  const titulo = ajustarTitulo(textoDe(tituloHtml));
  const { versiculo, referencia } = separarVersiculo(textoDe(versoHtml));
  const paragrafos = [...corpo.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)].map((m) => textoDe(m[1])).filter(Boolean);
  if (!titulo || !versiculo || !paragrafos.length) return null;

  const semanaHtml = blocoDiv(html, 'diaSemanaMeditacao');
  const marca = /href="\/([\w-]+)\/?"[^>]*class="[^"]*link-meditacao/.exec(html)?.[1] ?? null;
  return {
    dia,
    semana: semanaHtml ? textoDe(semanaHtml).toLowerCase() : '',
    titulo,
    versiculo,
    referencia,
    texto: paragrafos.join('\n\n'),
    marca,
  };
}

/** Converte a página no formato de devocional do app (a categoria é o nome do livro). */
export function paraDevocional(p: PaginaCpb, livro: string): Devocional {
  return { categoria: livro || 'Devocional', titulo: p.titulo, versiculo: p.versiculo, referencia: p.referencia, texto: p.texto };
}

/** Página de listagem ("Devocional Diário"): id do devocional de hoje e nome do livro do ano. */
export function lerListagemCpb(html: string): { id: number; livro: string } | null {
  const id = /href="[^"]*[?&](?:amp;|#038;)?p=(\d+)"[^>]*>\s*Ler Devocional/i.exec(html)?.[1];
  if (!id) return null;
  const livro = /class="mdl-card__title-text"[^>]*>([\s\S]*?)<\/h2>/i.exec(html)?.[1];
  return { id: Number(id), livro: livro ? textoDe(livro) : '' };
}

export interface LinkDoAno {
  url: string;
  dia: string;
  /** "dom", "seg"… */
  semana: string;
}

/** Página do ano: links de todos os dias já liberados ("Dom 13/dez"). */
export function lerAnoCpb(html: string): LinkDoAno[] {
  const out: LinkDoAno[] = [];
  const re = /<a\b[^>]*href="(https:\/\/mais\.cpb\.com\.br\/meditacao\/[^"#?]+)"[^>]*>([\s\S]*?)<\/a>/gi;
  for (const m of html.matchAll(re)) {
    const r = /([a-zçá]{3})\.?\s+(\d{1,2})\/([a-zç]{3})/i.exec(textoDe(m[2]));
    if (!r) continue;
    const mes = MESES.findIndex((n) => n.slice(0, 3) === r[3].toLowerCase());
    if (mes < 0) continue;
    out.push({
      url: m[1],
      dia: `${String(mes + 1).padStart(2, '0')}-${r[2].padStart(2, '0')}`,
      semana: r[1].toLowerCase().replace('sab', 'sáb'),
    });
  }
  return out;
}

/**
 * Data de um "MM-DD" a partir de hoje: meses anteriores ao atual são do ano que vem
 * (em dezembro, "01-05" é janeiro do ano seguinte).
 */
export function dataDoDia(mmdd: string, hoje: ISODate): ISODate {
  const ano = Number(hoje.slice(0, 4));
  return `${mmdd.slice(0, 2) < hoje.slice(5, 7) ? ano + 1 : ano}-${mmdd}`;
}

const semanaDe = (data: ISODate) => new Date(`${data}T12:00:00`).getDay();

/** A página é mesmo do dia `data` (e do livro esperado)? Confere o dia, o dia da semana e o livro. */
export function paginaConfere(p: PaginaCpb, data: ISODate, marca: string): boolean {
  if (p.dia !== data.slice(5)) return false;
  if (p.marca && p.marca !== marca) return false;
  return !p.semana || p.semana === DIAS_SEMANA[semanaDe(data)];
}

/** Link do ano para a data (descarta o do ano anterior que aparece na mesma lista, pelo dia da semana). */
export function linkDoDia(links: LinkDoAno[], data: ISODate): string | null {
  const semana = DIAS_SEMANA_CURTO[semanaDe(data)];
  return links.find((l) => l.dia === data.slice(5) && l.semana === semana)?.url ?? null;
}

/** O que o app lembra do site, por público (para não repetir trabalho no mesmo dia). */
export interface MetaPublicoCpb {
  /** Nome do livro do ano ("Fonte de Alegria"), vira a categoria. */
  livro?: string;
  /** Dia em que a última conferência terminou e quando (ms). */
  dia?: ISODate;
  verificado_em?: number;
  /** Id do devocional de hoje no site (ponto de partida para achar os próximos dias). */
  hoje?: { data: ISODate; id: number };
  /** Dia em que já completou os dias que faltavam no mês / já tentou os próximos dias. */
  mes?: ISODate;
  frente?: ISODate;
  /** Último erro (só para mostrar no menu). */
  erro?: string;
}

export type MetaCpb = Partial<Record<PublicoCpb, MetaPublicoCpb>>;

const ehData = (x: unknown): x is ISODate => typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x);

/** Limpa o que veio do armazenamento (nunca quebra o app por um dado estranho). */
export function metaCpbValida(raw: unknown): MetaCpb {
  const out: MetaCpb = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const p of ['adulto', 'jovem'] as const) {
    const m = (raw as Record<string, unknown>)[p] as Record<string, unknown> | undefined;
    if (!m || typeof m !== 'object') continue;
    const h = m.hoje as { data?: unknown; id?: unknown } | undefined;
    out[p] = {
      livro: typeof m.livro === 'string' ? m.livro.slice(0, 80) : undefined,
      dia: ehData(m.dia) ? m.dia : undefined,
      verificado_em: typeof m.verificado_em === 'number' ? m.verificado_em : undefined,
      hoje: h && ehData(h.data) && Number.isInteger(h.id) ? { data: h.data, id: h.id as number } : undefined,
      mes: ehData(m.mes) ? m.mes : undefined,
      frente: ehData(m.frente) ? m.frente : undefined,
      erro: typeof m.erro === 'string' ? m.erro.slice(0, 200) : undefined,
    };
  }
  return out;
}
