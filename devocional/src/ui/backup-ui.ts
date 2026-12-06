import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { montarBackup, nomeArquivoBackup, validarBackup } from '../core/backup';
import { todayISO } from '../core/dates';
import { state, substituirDados } from '../core/state';
import { confirmar, toast } from './feedback';

export async function exportarHistorico() {
  const backup = montarBackup(state.leituras, state.favoritos, state.grifos);
  const nome = nomeArquivoBackup(todayISO());
  const json = JSON.stringify(backup, null, 2);
  try {
    if (Capacitor.isNativePlatform()) {
      const { uri } = await Filesystem.writeFile({
        path: nome,
        data: json,
        directory: Directory.Cache,
        encoding: Encoding.UTF8,
      });
      try {
        await Share.share({ title: 'Backup do devocional', files: [uri], dialogTitle: 'Exportar histórico' });
      } catch (e) {
        // Usuário fechou a folha de compartilhar: não é erro.
        if (!/cancel/i.test(String((e as Error)?.message ?? e))) throw e;
      }
    } else {
      const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
      const a = Object.assign(document.createElement('a'), { href: url, download: nome });
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast('Backup baixado.');
    }
  } catch {
    toast('Não foi possível exportar o histórico.', 'erro');
  }
}

/** Abre o seletor de arquivo e restaura (com confirmação). */
export function restaurarBackup() {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'application/json,.json';
  input.style.display = 'none';
  document.body.appendChild(input);
  input.addEventListener(
    'change',
    async () => {
      const arquivo = input.files?.[0];
      input.remove();
      if (!arquivo) return;
      let texto: string;
      try {
        texto = await arquivo.text();
      } catch {
        toast('Não foi possível ler o arquivo.', 'erro');
        return;
      }
      const r = validarBackup(texto);
      if (!r.ok) {
        toast(`Backup inválido: ${r.erro}`, 'erro');
        return;
      }
      const nLeituras = Object.values(r.backup.leituras).filter((x) => x.lido).length;
      const nFav = r.backup.favoritos.length;
      const nGrifos = r.backup.grifos ? Object.keys(r.backup.grifos).length : 0;
      const ok = await confirmar({
        titulo: 'Restaurar backup?',
        mensagem: r.backup.grifos
          ? `O arquivo tem ${nLeituras} leitura(s), ${nFav} favorito(s) e ${nGrifos} versículo(s) grifado(s). Isso vai substituir seu histórico, favoritos e grifos atuais.`
          : `O arquivo tem ${nLeituras} leitura(s) e ${nFav} favorito(s). Isso vai substituir seu histórico e favoritos atuais (seus grifos da Bíblia são mantidos).`,
        ok: 'Substituir',
      });
      if (!ok) return;
      try {
        await substituirDados(r.backup.leituras, r.backup.favoritos, r.backup.grifos);
        toast('Backup restaurado com sucesso.');
      } catch {
        toast('Erro ao salvar os dados restaurados.', 'erro');
      }
    },
    { once: true },
  );
  input.click();
}
