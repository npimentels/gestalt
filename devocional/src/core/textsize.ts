/** Níveis de tamanho do texto de leitura (multiplicadores sobre o tamanho base). */
export const ESCALAS = [0.875, 1, 1.15, 1.3, 1.5, 1.7] as const;
export const ESCALA_PADRAO = 1; // índice de 1 (100%)

export function nivelValido(n: unknown): number {
  return typeof n === 'number' && Number.isInteger(n) && n >= 0 && n < ESCALAS.length
    ? n
    : ESCALA_PADRAO;
}

/** Próximo nível, preso entre o menor e o maior. */
export function mudarNivel(atual: number, delta: number): number {
  return Math.min(ESCALAS.length - 1, Math.max(0, nivelValido(atual) + delta));
}

export const porcentagem = (nivel: number) => `${Math.round(ESCALAS[nivelValido(nivel)] * 100)}%`;

export function aplicarEscala(nivel: number, root: HTMLElement = document.documentElement) {
  root.style.setProperty('--read-scale', String(ESCALAS[nivelValido(nivel)]));
}
