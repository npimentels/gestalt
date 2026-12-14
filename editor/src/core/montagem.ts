/**
 * Junta os trechos lidos de cada foto em devocionais (rascunhos), na ordem das fotos.
 * Um devocional que passa de uma página para outra chega em dois trechos: o segundo
 * vem marcado como continuação e é emendado no anterior. Módulo puro.
 */
import { addDays, isValidMMDD } from '../../../devocional/src/core/dates';
import type { LeituraFoto, Trecho } from './esquema';
import type { EstadoLote, Publico, Rascunho } from './tipos';

const pad = (n: number) => String(n).padStart(2, '0');

/** "MM-DD" a partir de dia/mês lidos; null se não formam uma data. */
export function mmddDe(dia: number | null, mes: number | null): string | null {
  if (dia == null || mes == null || !Number.isInteger(dia) || !Number.isInteger(mes)) return null;
  const k = `${pad(mes)}-${pad(dia)}`;
  return isValidMMDD(k) ? k : null;
}

/** Dia seguinte de um "MM-DD" (ano bissexto, para 29/02 existir; 31/12 → 01/01). */
export function diaSeguinte(mmdd: string): string {
  return addDays(`2024-${mmdd}`, 1).slice(5);
}

export const formatarMMDD = (mmdd: string) => (mmdd ? `${mmdd.slice(3)}/${mmdd.slice(0, 2)}` : '');

/** Normaliza espaços e quebras: parágrafos separados por uma linha em branco. */
export function limparTexto(t: string): string {
  return t
    .replace(/\r\n?/g, '\n')
    .split(/\n\s*\n/)
    .map((p) => p.replace(/\s*\n\s*/g, ' ').replace(/[ \t ]+/g, ' ').trim())
    .filter(Boolean)
    .join('\n\n');
}

/** Tira as aspas de fora do versículo (o app coloca as dele). */
export function limparVersiculo(v: string): string {
  const t = v.trim().replace(/\s+/g, ' ');
  const m = /^["“«'‘](.*)["”»'’]$/s.exec(t);
  return (m ? m[1] : t).trim();
}

/** Emenda a continuação de um devocional que passou para a página seguinte. */
export function emendar(a: string, b: string, meioDeParagrafo: boolean): string {
  const x = a.trimEnd();
  const y = b.trimStart();
  if (!x) return y;
  if (!y) return x;
  if (meioDeParagrafo) {
    // palavra cortada entre as páginas: "conver-" + "são"
    if (/\p{L}-$/u.test(x) && /^\p{Ll}/u.test(y)) return x.slice(0, -1) + y;
    return `${x} ${y}`;
  }
  return `${x}\n\n${y}`;
}

export interface Montagem {
  rascunhos: Rascunho[];
  lote: EstadoLote;
}

/**
 * Aplica a leitura de uma foto. Retorna novos arrays/objetos (não altera os recebidos).
 * `novoId` e `agora` são injetáveis para testes.
 */
export function aplicarLeitura(
  atual: Montagem,
  leitura: LeituraFoto,
  foto: { id: string; publico: Publico },
  novoId: () => string,
  agora = Date.now(),
): Montagem {
  const rascunhos = atual.rascunhos.map((r) => ({ ...r }));
  let { aberto, ultimaData } = atual.lote;
  const tocados = new Set<string>();

  if (!leitura.pagina_de_devocional || !leitura.trechos.length) {
    // foto que não é de devocional: não emenda nada através dela
    return { rascunhos, lote: { aberto: null, ultimaData } };
  }

  for (const t of leitura.trechos) {
    const texto = limparTexto(t.texto);
    const alvo = t.continua_da_foto_anterior && aberto ? rascunhos.find((r) => r.id === aberto) : undefined;
    if (alvo) {
      alvo.texto = emendar(alvo.texto, texto, t.comeca_no_meio_de_paragrafo);
      preencherVazios(alvo, t);
      if (!alvo.fotos.includes(foto.id)) alvo.fotos.push(foto.id);
      tocados.add(alvo.id);
      continue;
    }
    const duvidas: string[] = [];
    let mmdd = mmddDe(t.dia, t.mes);
    if (!mmdd && t.continua_da_foto_anterior) {
      duvidas.push('Começa no meio de um devocional: a página anterior não veio neste lote. Confira o início.');
    } else if (!mmdd && ultimaData) {
      mmdd = diaSeguinte(ultimaData);
      duvidas.push(`A data não aparece na foto; deduzi ${formatarMMDD(mmdd)} pela sequência. Confira.`);
    } else if (!mmdd) {
      duvidas.push('A data não aparece na foto. Escolha o dia.');
    }
    const r: Rascunho = {
      id: novoId(),
      publico: foto.publico,
      mmdd: mmdd ?? '',
      categoria: t.categoria_sugerida.trim(),
      titulo: t.titulo.trim(),
      versiculo: limparVersiculo(t.versiculo),
      referencia: t.referencia.trim(),
      texto,
      fotos: [foto.id],
      duvidas,
      revisado: false,
      criado_em: agora,
    };
    rascunhos.push(r);
    tocados.add(r.id);
    aberto = r.id;
    if (r.mmdd) ultimaData = r.mmdd;
  }

  if (leitura.duvidas.length) {
    for (const r of rascunhos) {
      if (!tocados.has(r.id)) continue;
      const n = r.fotos.indexOf(foto.id) + 1;
      for (const d of leitura.duvidas) r.duvidas.push(r.fotos.length > 1 ? `Foto ${n}, ${d}` : d);
    }
  }
  return { rascunhos, lote: { aberto, ultimaData } };
}

function preencherVazios(r: Rascunho, t: Trecho) {
  if (!r.titulo && t.titulo.trim()) r.titulo = t.titulo.trim();
  if (!r.versiculo && t.versiculo.trim()) r.versiculo = limparVersiculo(t.versiculo);
  if (!r.referencia && t.referencia.trim()) r.referencia = t.referencia.trim();
  if (!r.categoria && t.categoria_sugerida.trim()) r.categoria = t.categoria_sugerida.trim();
  if (!r.mmdd) r.mmdd = mmddDe(t.dia, t.mes) ?? '';
}

/** O que falta para o rascunho poder ir para o app. Lista vazia = pronto. */
export function pendencias(r: Rascunho): string[] {
  const f: string[] = [];
  if (!isValidMMDD(r.mmdd)) f.push('dia');
  if (!r.titulo.trim()) f.push('título');
  if (!r.categoria.trim()) f.push('categoria');
  if (!r.versiculo.trim()) f.push('versículo');
  if (!r.referencia.trim()) f.push('referência');
  if (!r.texto.trim()) f.push('texto');
  return f;
}
