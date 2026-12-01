import { describe, expect, it } from 'vitest';
import { ESCALAS, ESCALA_PADRAO, mudarNivel, nivelValido, porcentagem } from '../src/core/textsize';

describe('tamanho do texto', () => {
  it('padrão é 100%', () => {
    expect(ESCALAS[ESCALA_PADRAO]).toBe(1);
    expect(porcentagem(ESCALA_PADRAO)).toBe('100%');
  });
  it('aumenta e diminui dentro dos limites', () => {
    expect(mudarNivel(1, 1)).toBe(2);
    expect(mudarNivel(0, -1)).toBe(0);
    expect(mudarNivel(ESCALAS.length - 1, 1)).toBe(ESCALAS.length - 1);
    expect(porcentagem(ESCALAS.length - 1)).toBe('170%');
  });
  it('valor salvo inválido volta ao padrão', () => {
    expect(nivelValido(null)).toBe(ESCALA_PADRAO);
    expect(nivelValido(99)).toBe(ESCALA_PADRAO);
    expect(nivelValido(1.5)).toBe(ESCALA_PADRAO);
    expect(nivelValido(4)).toBe(4);
  });
});
