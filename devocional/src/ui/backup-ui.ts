import { contarAnotacoes } from '../core/licao-notas';
import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { conectarOnline, onlineAtual, sincronizarOnline } from '../core/sincronia';
import { montarBackup, nomeArquivoBackup, validarBackup } from '../core/backup';
import { todayISO } from '../core/dates';
import { carregarLivro } from '../core/content';
import { contar, validarPacote } from '../core/pacote';
import { PUBLICO_LABEL, PUBLICOS } from '../core/reading';
import { importarDevocionais, state, substituirDados } from '../core/state';
import { confirmar, toast } from './feedback';

export async function exportarHistorico() {
  const backup = montarBackup(state.leituras, state.favoritos, state.grifos, new Date(), {
    devocionais: state.importados,
    estudos: state.estudos,
    anotacoes: state.anotacoes,
    anotacoesDevocional: state.anotacoesDev,
    notasBiblia: state.notasBiblia,
  });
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

/** Abre o seletor de arquivo .json e entrega o texto lido. */
function escolherJson(aoLer: (texto: string) => void | Promise<void>) {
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
      await aoLer(texto);
    },
    { once: true },
  );
  input.click();
}

/** Importa um pacote gerado pelo Devocional Editor (com confirmação). */
export function importarPacote() {
  escolherJson(async (texto) => {
    const r = validarPacote(texto);
    if (!r.ok) {
      toast(r.erro, 'erro');
      return;
    }
    let substitui = 0;
    for (const p of PUBLICOS) {
      const novos = Object.keys(r.conteudo[p] ?? {});
      if (!novos.length) continue;
      const atual = await carregarLivro(p);
      substitui += novos.filter((k) => atual[k]).length;
    }
    const partes = PUBLICOS.filter((p) => r.porPublico[p]).map((p) => `${PUBLICO_LABEL[p]}: ${r.porPublico[p]}`);
    const ok = await confirmar({
      titulo: `Importar ${r.total} ${r.total === 1 ? 'devocional' : 'devocionais'}?`,
      mensagem:
        `${partes.join(' · ')}.` +
        (substitui ? ` ${substitui} ${substitui === 1 ? 'substitui um texto' : 'substituem textos'} que já existe${substitui === 1 ? '' : 'm'} no mesmo dia.` : '') +
        (r.ignorados ? ` ${r.ignorados} incompleto(s) no arquivo será(ão) ignorado(s).` : ''),
      ok: 'Importar',
    });
    if (!ok) return;
    try {
      const n = await importarDevocionais(r.conteudo);
      const fora = r.total - n;
      const msg = n
        ? `${n} ${n === 1 ? 'devocional importado' : 'devocionais importados'}.` +
          (fora ? ` ${fora} de meses que já passaram ou estão longe ficaram de fora (o app guarda o mês atual e os 3 seguintes).` : '')
        : 'Nenhum devocional do mês atual ou dos 3 seguintes neste arquivo.';
      if (r.gist && onlineAtual()?.gist !== r.gist) {
        // o arquivo veio de um editor que publica online: liga o app a ele
        await conectarOnline(r.gist);
        void sincronizarOnline(true);
        toast(`${msg} Os próximos chegam sozinhos pela internet.`);
      } else {
        toast(msg);
      }
    } catch {
      toast('Erro ao salvar os devocionais.', 'erro');
    }
  });
}

/** Abre o seletor de arquivo e restaura (com confirmação). */
export function restaurarBackup() {
  escolherJson(async (texto) => {
    const r = validarBackup(texto);
    if (!r.ok) {
      toast(`Backup inválido: ${r.erro}`, 'erro');
      return;
    }
    const nLeituras = Object.values(r.backup.leituras).filter((x) => x.lido).length;
    const nFav = r.backup.favoritos.length;
    const nGrifos = r.backup.grifos ? Object.keys(r.backup.grifos).length : 0;
    const nDev = r.backup.devocionais ? contar(r.backup.devocionais).total : 0;
    const ok = await confirmar({
      titulo: 'Restaurar backup?',
      mensagem:
        (r.backup.grifos
          ? `O arquivo tem ${nLeituras} leitura(s), ${nFav} favorito(s) e ${nGrifos} versículo(s) grifado(s). Isso vai substituir seu histórico, favoritos e grifos atuais.`
          : `O arquivo tem ${nLeituras} leitura(s) e ${nFav} favorito(s). Isso vai substituir seu histórico e favoritos atuais (seus grifos da Bíblia são mantidos).`) +
        (nDev ? ` Os ${nDev} devocional(is) importado(s) do arquivo serão somados aos seus.` : '') +
        (r.backup.estudos ? ` Os ${Object.keys(r.backup.estudos).length} dia(s) de lição estudados também serão restaurados.` : '') +
        (r.backup.anotacoes || r.backup.anotacoesDevocional || r.backup.notasBiblia
          ? (() => {
              const l = contarAnotacoes(r.backup.anotacoes ?? {});
              const d = contarAnotacoes(r.backup.anotacoesDevocional ?? {});
              const nb = Object.keys(r.backup.notasBiblia ?? {}).length;
              return ` Grifos e comentários da lição e dos devocionais e comentários da Bíblia que vierem no arquivo substituem os atuais (${l.grifos + d.grifos} grifo(s), ${l.notas + d.notas + nb} comentário(s)).`;
            })()
          : ''),
      ok: 'Substituir',
    });
    if (!ok) return;
    try {
      await substituirDados(r.backup.leituras, r.backup.favoritos, {
        grifos: r.backup.grifos,
        estudos: r.backup.estudos,
        anotacoes: r.backup.anotacoes,
        anotacoesDev: r.backup.anotacoesDevocional,
        notasBiblia: r.backup.notasBiblia,
      });
      const n = r.backup.devocionais ? await importarDevocionais(r.backup.devocionais) : 0;
      toast(nDev && n ? `Backup restaurado, com ${n} devocional(is) importado(s).` : 'Backup restaurado com sucesso.');
    } catch {
      toast('Erro ao salvar os dados restaurados.', 'erro');
    }
  });
}
