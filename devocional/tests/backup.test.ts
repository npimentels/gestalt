import { describe, expect, it } from 'vitest';
import { montarBackup, nomeArquivoBackup, validarBackup } from '../src/core/backup';

describe('backup', () => {
  const leituras = { '2026-09-10': { lido: true, lido_em: '2026-09-10', publico: 'adulto' as const } };

  it('ida e volta', () => {
    const b = montarBackup(leituras, ['2026-09-10'], {}, new Date('2026-09-10T12:00:00Z'));
    const r = validarBackup(JSON.stringify(b));
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.backup.leituras).toEqual(leituras);
      expect(r.backup.favoritos).toEqual(['2026-09-10']);
    }
  });

  it('nome do arquivo', () => {
    expect(nomeArquivoBackup('2026-09-10')).toBe('devocional-backup-2026-09-10.json');
  });

  it('rejeita arquivos inválidos', () => {
    expect(validarBackup('não é json').ok).toBe(false);
    expect(validarBackup('[]').ok).toBe(false);
    expect(validarBackup('{"versao":1,"favoritos":[]}').ok).toBe(false);
    expect(
      validarBackup(JSON.stringify({ versao: 1, leituras: { '2026-13-01': leituras['2026-09-10'] }, favoritos: [] })).ok,
    ).toBe(false);
    expect(
      validarBackup(
        JSON.stringify({ versao: 1, leituras: { '2026-09-10': { lido: true, lido_em: 'x', publico: 'adulto' } }, favoritos: [] }),
      ).ok,
    ).toBe(false);
    expect(validarBackup(JSON.stringify({ versao: 1, leituras: {}, favoritos: ['ontem'] })).ok).toBe(false);
    expect(validarBackup(JSON.stringify({ versao: 99, leituras: {}, favoritos: [] })).ok).toBe(false);
  });

  it('inclui e valida grifos da Bíblia', () => {
    const grifos = { 'JHN.3.16': { cor: 'amarelo' as const, em: 1 } };
    const r = validarBackup(JSON.stringify(montarBackup(leituras, [], grifos)));
    expect(r.ok && r.backup.grifos).toEqual(grifos);
    // grifo com livro ou cor inválidos é rejeitado
    const ruim = (g: unknown) => JSON.stringify({ versao: 1, leituras: {}, favoritos: [], grifos: g });
    expect(validarBackup(ruim({ 'XXX.1.1': { cor: 'amarelo', em: 1 } })).ok).toBe(false);
    expect(validarBackup(ruim({ 'JHN.3.16': { cor: 'roxo', em: 1 } })).ok).toBe(false);
    expect(validarBackup(ruim([])).ok).toBe(false);
  });

  it('backup antigo sem grifos continua válido (e não traz grifos)', () => {
    const r = validarBackup(JSON.stringify({ versao: 1, exportado_em: '', leituras, favoritos: [] }));
    expect(r.ok).toBe(true);
    expect(r.ok && 'grifos' in r.backup).toBe(false);
  });
});
