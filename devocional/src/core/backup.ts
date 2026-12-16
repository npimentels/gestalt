import { grifoValido, limparNotasBiblia, type Grifos, type NotasBiblia } from './biblia';
import { isValidISO, type ISODate } from './dates';
import { contar, conteudoValido, type Conteudo } from './pacote';
import { estudosValidos, type Estudos } from './licao';
import { anotacoesValidas, CHAVE_DEVOCIONAL, type AnotacoesLicao } from './licao-notas';
import { PUBLICOS, type Leituras, type Publico } from './reading';

export const BACKUP_VERSAO = 1;

export interface Backup {
  versao: number;
  exportado_em: string;
  leituras: Leituras;
  favoritos: ISODate[];
  /** Versículos grifados na Bíblia (opcional: backups antigos não têm). */
  grifos?: Grifos;
  /** Devocionais importados do editor (opcional). */
  devocionais?: Conteudo;
  /** Dias da lição da Escola Sabatina marcados como estudados (opcional). */
  estudos?: Estudos;
  /** Grifos e comentários na lição (opcional). */
  anotacoes?: AnotacoesLicao;
  /** Grifos e comentários nos devocionais (opcional). */
  anotacoesDevocional?: AnotacoesLicao;
  /** Comentários em versículos da Bíblia (opcional). */
  notasBiblia?: NotasBiblia;
}

export interface ExtrasBackup {
  devocionais?: Conteudo;
  estudos?: Estudos;
  anotacoes?: AnotacoesLicao;
  anotacoesDevocional?: AnotacoesLicao;
  notasBiblia?: NotasBiblia;
}

export function montarBackup(
  leituras: Leituras,
  favoritos: ISODate[],
  grifos: Grifos = {},
  agora = new Date(),
  extras: ExtrasBackup = {},
): Backup {
  const cheio = (o: object | undefined) => !!o && Object.keys(o).length > 0;
  return {
    versao: BACKUP_VERSAO,
    exportado_em: agora.toISOString(),
    leituras,
    favoritos: [...favoritos].sort(),
    grifos,
    ...(extras.devocionais && contar(extras.devocionais).total ? { devocionais: extras.devocionais } : {}),
    ...(cheio(extras.estudos) ? { estudos: extras.estudos } : {}),
    ...(cheio(extras.anotacoes) ? { anotacoes: extras.anotacoes } : {}),
    ...(cheio(extras.anotacoesDevocional) ? { anotacoesDevocional: extras.anotacoesDevocional } : {}),
    ...(cheio(extras.notasBiblia) ? { notasBiblia: extras.notasBiblia } : {}),
  };
}

export function nomeArquivoBackup(hoje: ISODate): string {
  return `devocional-backup-${hoje}.json`;
}

export type ResultadoValidacao =
  | { ok: true; backup: Backup }
  | { ok: false; erro: string };

/**
 * Valida o conteúdo de um arquivo de backup. Não altera nada:
 * só devolve um objeto limpo se TUDO estiver correto.
 */
export function validarBackup(texto: string): ResultadoValidacao {
  let raw: unknown;
  try {
    raw = JSON.parse(texto);
  } catch {
    return { ok: false, erro: 'O arquivo não é um JSON válido.' };
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, erro: 'Formato de backup não reconhecido.' };
  }
  const o = raw as Record<string, unknown>;
  if (typeof o.versao !== 'number') return { ok: false, erro: 'Backup sem versão.' };
  if (o.versao > BACKUP_VERSAO) {
    return { ok: false, erro: 'Backup criado por uma versão mais nova do app.' };
  }
  if (!o.leituras || typeof o.leituras !== 'object' || Array.isArray(o.leituras)) {
    return { ok: false, erro: 'Backup sem histórico de leituras.' };
  }
  if (!Array.isArray(o.favoritos)) return { ok: false, erro: 'Backup sem lista de favoritos.' };

  const leituras: Leituras = {};
  for (const [data, r] of Object.entries(o.leituras as Record<string, unknown>)) {
    if (!isValidISO(data)) return { ok: false, erro: `Data inválida no histórico: ${data}` };
    const reg = r as Record<string, unknown> | null;
    if (
      !reg ||
      typeof reg !== 'object' ||
      typeof reg.lido !== 'boolean' ||
      !isValidISO(reg.lido_em) ||
      !PUBLICOS.includes(reg.publico as Publico)
    ) {
      return { ok: false, erro: `Registro inválido no dia ${data}.` };
    }
    leituras[data] = { lido: reg.lido, lido_em: reg.lido_em, publico: reg.publico as Publico };
  }
  const favoritos: ISODate[] = [];
  for (const f of o.favoritos) {
    if (!isValidISO(f)) return { ok: false, erro: `Favorito inválido: ${String(f)}` };
    if (!favoritos.includes(f)) favoritos.push(f);
  }
  let grifos: Grifos | undefined;
  if (o.grifos !== undefined) {
    if (!o.grifos || typeof o.grifos !== 'object' || Array.isArray(o.grifos)) {
      return { ok: false, erro: 'Lista de grifos inválida.' };
    }
    grifos = {};
    for (const [k, g] of Object.entries(o.grifos as Record<string, unknown>)) {
      if (!grifoValido(k, g)) return { ok: false, erro: `Grifo inválido: ${k}` };
      grifos[k] = g;
    }
  }
  let devocionais: Conteudo | undefined;
  if (o.devocionais !== undefined) {
    devocionais = conteudoValido(o.devocionais);
    if (!contar(devocionais).total) devocionais = undefined;
  }
  let estudos: Estudos | undefined;
  if (o.estudos !== undefined) {
    if (!o.estudos || typeof o.estudos !== 'object' || Array.isArray(o.estudos)) {
      return { ok: false, erro: 'Lista de estudos da lição inválida.' };
    }
    estudos = estudosValidos(o.estudos);
  }
  let anotacoes: AnotacoesLicao | undefined;
  if (o.anotacoes !== undefined) {
    if (!o.anotacoes || typeof o.anotacoes !== 'object' || Array.isArray(o.anotacoes)) {
      return { ok: false, erro: 'Anotações da lição inválidas.' };
    }
    anotacoes = anotacoesValidas(o.anotacoes);
  }
  const objeto = (x: unknown) => !!x && typeof x === 'object' && !Array.isArray(x);
  let anotacoesDevocional: AnotacoesLicao | undefined;
  if (o.anotacoesDevocional !== undefined) {
    if (!objeto(o.anotacoesDevocional)) return { ok: false, erro: 'Anotações dos devocionais inválidas.' };
    anotacoesDevocional = anotacoesValidas(o.anotacoesDevocional, CHAVE_DEVOCIONAL);
  }
  let notasBiblia: NotasBiblia | undefined;
  if (o.notasBiblia !== undefined) {
    if (!objeto(o.notasBiblia)) return { ok: false, erro: 'Comentários da Bíblia inválidos.' };
    notasBiblia = limparNotasBiblia(o.notasBiblia);
  }
  return {
    ok: true,
    backup: {
      versao: o.versao,
      exportado_em: typeof o.exportado_em === 'string' ? o.exportado_em : '',
      leituras,
      favoritos: favoritos.sort(),
      ...(grifos ? { grifos } : {}),
      ...(devocionais ? { devocionais } : {}),
      ...(estudos ? { estudos } : {}),
      ...(anotacoes ? { anotacoes } : {}),
      ...(anotacoesDevocional ? { anotacoesDevocional } : {}),
      ...(notasBiblia ? { notasBiblia } : {}),
    },
  };
}
