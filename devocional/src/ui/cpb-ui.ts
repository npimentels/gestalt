import { sincronizarCpb } from '../core/cpb-sync';
import { state, subscribe } from '../core/state';
import { toast } from './feedback';

/** Confere o site da CPB. Automático: silencioso. Manual (menu): sempre diz o resultado. */
export async function atualizarCpb(manual = false) {
  const p = sincronizarCpb(manual);
  if (!p) return;
  const r = await p;
  if (!manual) return;
  if (!r.ok) toast(r.erro, 'erro');
  else toast(r.novos ? `${r.novos} ${r.novos === 1 ? 'devocional baixado' : 'devocionais baixados'} da CPB.` : 'Tudo em dia com a CPB.');
}

/** Quando o dia vira ou o público muda, confere de novo (cada público tem o seu livro). */
export function ligarCpb() {
  let chave = `${state.publico}|${state.hoje}`;
  subscribe(() => {
    const agora = `${state.publico}|${state.hoje}`;
    if (agora === chave) return;
    chave = agora;
    void atualizarCpb();
  });
}
