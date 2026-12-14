/** Gera o pacote .json com os devocionais completos e abre o "Compartilhar" do Android. */
import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { contar, nomeArquivoPacote } from '../../../devocional/src/core/pacote';
import { PUBLICO_LABEL, PUBLICOS } from '../../../devocional/src/core/reading';
import { todayISO } from '../../../devocional/src/core/dates';
import { confirmar, toast } from '../../../devocional/src/ui/feedback';
import { atualizarRascunho, diasRepetidos, montarExportacao } from '../core/editor';

export async function exportar() {
  const { pacote, prontos, incompletos } = montarExportacao();
  if (!prontos.length) {
    toast('Nenhum devocional completo ainda. Preencha dia, título, versículo e texto.', 'erro');
    return;
  }
  const { total, porPublico } = contar(pacote.conteudo);
  const naoRevisados = prontos.filter((r) => !r.revisado).length;
  const repetidos = diasRepetidos(prontos).size;
  const partes = PUBLICOS.filter((p) => porPublico[p]).map((p) => `${PUBLICO_LABEL[p]}: ${porPublico[p]}`);
  const msg = [
    `${partes.join(' · ')}.`,
    naoRevisados ? `${naoRevisados} ainda não ${naoRevisados === 1 ? 'foi revisado' : 'foram revisados'}.` : '',
    incompletos ? `${incompletos} incompleto${incompletos === 1 ? ' fica' : 's ficam'} de fora.` : '',
    'Vou salvar um arquivo para você abrir no app.',
    repetidos ? `Há ${repetidos} dia${repetidos === 1 ? '' : 's'} repetido${repetidos === 1 ? '' : 's'}: vale o mais recente.` : '',
  ]
    .filter(Boolean)
    .join(' ');
  if (!(await confirmar({ titulo: `Enviar ${total} devocionais?`, mensagem: msg, ok: 'Enviar' }))) return;

  const nome = nomeArquivoPacote(todayISO());
  const json = JSON.stringify(pacote, null, 2);
  let ondeFicou = '';
  try {
    if (Capacitor.isNativePlatform()) {
      // 1º: salva direto em Documentos/Devocional, onde o app principal acha pelo seletor de arquivos.
      try {
        await Filesystem.writeFile({
          path: `Devocional/${nome}`,
          data: json,
          directory: Directory.Documents,
          encoding: Encoding.UTF8,
          recursive: true,
        });
        ondeFicou = 'Salvo em Documentos › Devocional.';
      } catch {
        // Android 10 ou sem acesso: manda pelo "Compartilhar" (Drive, WhatsApp, e-mail...).
        const { uri } = await Filesystem.writeFile({ path: nome, data: json, directory: Directory.Cache, encoding: Encoding.UTF8 });
        try {
          await Share.share({ title: 'Devocionais', files: [uri], dialogTitle: 'Salvar os devocionais em…' });
        } catch (e) {
          if (/cancel/i.test(String((e as Error)?.message ?? e))) return;
          throw e;
        }
      }
    } else {
      const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
      const a = Object.assign(document.createElement('a'), { href: url, download: nome });
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      ondeFicou = 'Arquivo baixado.';
    }
  } catch {
    toast('Não foi possível gerar o arquivo.', 'erro');
    return;
  }
  const agora = Date.now();
  for (const r of prontos) await atualizarRascunho(r.id, { exportado_em: agora }, true);
  await atualizarRascunho(prontos[0].id, {});
  toast(`${ondeFicou} No app: Menu › Importar devocionais.`.trim());
}
