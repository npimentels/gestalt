/** Publica os devocionais completos no Gist do GitHub; o app Devocional baixa sozinho. */
import { Capacitor } from '@capacitor/core';
import { linkConectar } from '../../../devocional/src/core/online';
import { contar } from '../../../devocional/src/core/pacote';
import { PUBLICO_LABEL, PUBLICOS } from '../../../devocional/src/core/reading';
import { confirmar, toast } from '../../../devocional/src/ui/feedback';
import { atualizarRascunho, diasRepetidos, estado, montarExportacao, salvarConfig } from '../core/editor';
import { publicar } from '../core/github';

let publicando = false;

/** Abre o app Devocional (mesmo celular) já ligado ao Gist. */
export function conectarApp() {
  const gist = estado.config.gist;
  if (!gist) return toast('Publique pelo menos uma vez antes de conectar.', 'erro');
  if (!Capacitor.isNativePlatform()) return toast(`Link: ${linkConectar(gist)}`);
  window.location.href = linkConectar(gist);
}

export async function publicarOnline() {
  if (publicando) return;
  const { conteudo, prontos, incompletos } = montarExportacao();
  if (!prontos.length) {
    toast('Nenhum devocional completo ainda. Preencha dia, título, versículo e texto.', 'erro');
    return;
  }
  const { total, porPublico } = contar(conteudo);
  const naoRevisados = prontos.filter((r) => !r.revisado).length;
  const repetidos = diasRepetidos(prontos).size;
  const msg = [
    `${PUBLICOS.filter((p) => porPublico[p]).map((p) => `${PUBLICO_LABEL[p]}: ${porPublico[p]}`).join(' · ')}.`,
    naoRevisados ? `${naoRevisados} ainda não ${naoRevisados === 1 ? 'foi revisado' : 'foram revisados'}.` : '',
    incompletos ? `${incompletos} incompleto${incompletos === 1 ? ' fica' : 's ficam'} de fora.` : '',
    repetidos ? `Há ${repetidos} dia${repetidos === 1 ? '' : 's'} repetido${repetidos === 1 ? '' : 's'}: vale o mais recente.` : '',
    'O app Devocional baixa sozinho quando abrir com internet.',
  ]
    .filter(Boolean)
    .join(' ');
  if (!(await confirmar({ titulo: `Publicar ${total} ${total === 1 ? 'devocional' : 'devocionais'}?`, mensagem: msg, ok: 'Publicar' }))) return;

  publicando = true;
  document.querySelector<HTMLButtonElement>('[data-acao="publicar"]')?.setAttribute('disabled', '');
  toast('Publicando…');
  try {
    const r = await publicar(estado.config.token, estado.config.gist, conteudo);
    const gistMudou = r.gist !== estado.config.gist;
    await salvarConfig({ gist: r.gist });
    const agora = Date.now();
    for (const x of prontos) await atualizarRascunho(x.id, { exportado_em: agora }, true);
    await atualizarRascunho(prontos[0].id, {});
    if (r.criado || gistMudou) {
      const sim = await confirmar({
        titulo: 'Publicado! Falta conectar o app',
        mensagem:
          `${r.total} ${r.total === 1 ? 'devocional está' : 'devocionais estão'} online. Na primeira vez, o app Devocional precisa saber onde buscar: ` +
          'toque em Conectar e ele abre já baixando. Em outro celular, envie o arquivo (Salvar arquivo) e importe lá uma vez.',
        ok: 'Conectar',
        cancelar: 'Depois',
      });
      if (sim) conectarApp();
    } else {
      toast(
        r.enviados
          ? `Publicado! ${r.enviados} ${r.enviados === 1 ? 'devocional novo ou alterado' : 'devocionais novos ou alterados'}. ${r.total} online no total.`
          : `Já estava tudo online (${r.total} devocionais).`,
      );
    }
  } catch (e) {
    toast(e instanceof Error ? e.message : 'Não foi possível publicar.', 'erro');
  } finally {
    publicando = false;
    document.querySelector<HTMLButtonElement>('[data-acao="publicar"]')?.removeAttribute('disabled');
  }
}
