/** "Bom dia" até 12h, "Boa tarde" até 18h, "Boa noite" depois (e de madrugada, até 5h). */
export function saudacao(agora: Date = new Date()): string {
  const h = agora.getHours();
  if (h >= 5 && h < 12) return 'Bom dia';
  if (h >= 12 && h < 18) return 'Boa tarde';
  return 'Boa noite';
}

export const NOME_MAX = 24;

/** Nome como vai aparecer: sem espaços sobrando, sem quebras, no máximo NOME_MAX letras. */
export function limparNome(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return [...raw.replace(/\s+/g, ' ').trim()].slice(0, NOME_MAX).join('').trim();
}
