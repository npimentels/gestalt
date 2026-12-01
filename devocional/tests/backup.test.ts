import { describe, expect, it } from 'vitest';
import { montarBackup, nomeArquivoBackup, validarBackup } from '../src/core/backup';

describe('backup', () => {
  const leituras = { '2026-09-10': { lido: true, lido_em: '2026-09-10', publico: 'adulto' as const } };

  it('ida e volta', () => {
    const b = montarBackup(leituras, ['2026-09-10'], new Date('2026-09-10T12:00:00Z'));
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
});
