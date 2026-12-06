import { carregarTextoLivro, formatarRef, livroPorId } from './biblia';
import { diasEntre, type ISODate } from './dates';

/**
 * Versículos conhecidos e encorajadores, um por dia, em rodízio.
 * Formato "LIVRO.cap.v" ou "LIVRO.cap.v1-v2". A ordem já vem misturada
 * (AT/NT, temas) para dias seguidos não repetirem o mesmo livro.
 */
export const VERSICULOS_DO_DIA = [
  'PSA.23.1', 'JHN.3.16', 'ISA.41.10', 'PHP.4.13', 'PRO.3.5-6', 'ROM.8.28', 'JER.29.11', 'MAT.11.28',
  'PSA.46.1', 'JOS.1.9', '2CO.5.17', 'LAM.3.22-23', 'JHN.14.6', 'PSA.121.1-2', 'GAL.2.20', 'ISA.40.31',
  'MAT.6.33', 'PSA.37.5', 'EPH.2.8-9', 'DEU.31.6', 'JHN.16.33', 'PSA.119.105', 'ROM.12.2', 'HEB.11.1',
  'PSA.27.1', '1CO.13.4', 'ISA.26.3', 'PHP.4.6-7', 'PSA.34.8', 'MAT.5.14', 'NUM.6.24-26', '1JN.4.19',
  'PSA.91.1-2', 'ROM.5.8', 'ZEP.3.17', 'JHN.15.5', 'PSA.139.14', 'COL.3.23', 'ISA.43.2', '2TI.1.7',
  'PSA.16.11', 'MAT.28.20', 'PRO.16.3', 'JAS.1.5', 'PSA.30.5', '1PE.5.7', 'MIC.6.8', 'JHN.8.32',
  'PSA.55.22', 'ROM.15.13', 'ISA.53.5', 'HEB.13.8', 'PSA.62.1-2', 'MRK.10.27', 'EXO.14.14', '1JN.1.9',
  'PSA.103.2-3', 'GAL.6.9', 'ISA.55.8-9', 'JHN.10.10', 'PSA.4.8', 'ROM.10.9', 'HAB.3.17-18', 'EPH.3.20',
  'PSA.42.11', 'MAT.7.7', 'PRO.18.10', '2CO.12.9', 'PSA.118.24', 'JHN.11.25', '1SA.16.7', 'PHP.1.6',
  'PSA.32.8', 'HEB.4.16', 'ISA.12.2', 'LUK.1.37', 'PSA.18.2', 'ROM.8.38-39', 'JOB.19.25', '1TH.5.16-18',
  'PSA.19.14', 'JHN.13.34', 'ECC.3.1', 'COL.3.15', 'PSA.100.4-5', 'MAT.5.8', 'NEH.8.10', '1CO.10.13',
  'PSA.145.18', 'JAS.4.8', 'ISA.30.15', 'REV.21.4', 'PSA.40.1', 'EPH.4.32', 'PRO.4.23', 'JHN.14.27',
  'PSA.56.3', 'ROM.12.12', 'JER.33.3', '2TH.3.3', 'PSA.73.26', 'MAT.6.34', 'ISA.54.10', '1PE.2.9',
  'PSA.51.10', 'GAL.5.22-23', 'DEU.33.27', 'JHN.6.35', 'PSA.94.19', 'HEB.12.2', 'ISA.58.11', 'LUK.6.31',
  'PSA.28.7', 'PHP.4.19', 'PRO.3.9-10', 'JHN.1.12', 'PSA.84.11', '2CO.4.16-17', 'MAL.3.10', 'ROM.8.1',
  'PSA.86.5', 'COL.2.6-7', 'ISA.9.6', '1JN.4.18', 'PSA.143.8', 'MAT.5.16', '2CH.7.14', 'JAS.1.17',
  'PSA.33.20-22', 'EPH.6.10', 'JER.17.7', 'JHN.15.13', 'PSA.9.9-10', 'ROM.6.23', 'ISA.61.1', 'HEB.10.23',
  'PSA.63.1', '1CO.16.14', 'PRO.17.17', 'MAT.5.9', 'PSA.112.7', '2PE.3.9', 'ISA.46.4', 'JHN.3.30',
  'PSA.147.3', 'PHP.3.13-14', 'GEN.28.15', 'REV.3.20', 'PSA.31.24', 'ROM.8.31', 'EZK.36.26', '1TI.4.12',
  'PSA.90.12', 'LUK.12.32', 'ISA.40.8', 'TIT.3.5', 'PSA.130.5', 'JHN.20.29', 'PRO.22.6', 'EPH.5.2',
  'PSA.125.1', '1PE.1.3', 'JOL.2.25-26', 'MAT.18.20', 'PSA.36.7', 'GAL.5.1', 'ISA.60.1', 'NAM.1.7',
] as const;

export interface RefVersiculo {
  livro: string;
  cap: number;
  /** versículos em ordem (um ou uma faixa) */
  versos: number[];
}

export function lerRefVersiculo(ref: string): RefVersiculo | null {
  const m = /^([1-3A-Z]{3})\.(\d+)\.(\d+)(?:-(\d+))?$/.exec(ref);
  if (!m || !livroPorId(m[1])) return null;
  const v1 = Number(m[3]);
  const v2 = m[4] ? Number(m[4]) : v1;
  if (v2 < v1) return null;
  return {
    livro: m[1],
    cap: Number(m[2]),
    versos: Array.from({ length: v2 - v1 + 1 }, (_, i) => v1 + i),
  };
}

/** Mesmo versículo o dia inteiro; muda à meia-noite e dá a volta na lista. */
export function versiculoDoDia(hoje: ISODate): RefVersiculo {
  const n = VERSICULOS_DO_DIA.length;
  const i = ((diasEntre('2000-01-01', hoje) % n) + n) % n;
  return lerRefVersiculo(VERSICULOS_DO_DIA[i])!;
}

export interface VersiculoComTexto extends RefVersiculo {
  texto: string;
  referencia: string; // "Salmos 23:1"
}

export async function textoDoVersiculo(ref: RefVersiculo): Promise<VersiculoComTexto | null> {
  const livro = await carregarTextoLivro(ref.livro);
  const versos = livro?.caps[ref.cap - 1];
  if (!versos) return null;
  const partes = ref.versos.map((v) => versos[v - 1]).filter(Boolean);
  if (!partes.length) return null;
  const texto = partes.join(' ');
  return {
    ...ref,
    // versículos que continuam a frase anterior começam com minúscula
    texto: texto.charAt(0).toLocaleUpperCase('pt-BR') + texto.slice(1),
    referencia: formatarRef(ref.livro, ref.cap, ref.versos),
  };
}
