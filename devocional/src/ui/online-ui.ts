import { gistDoLink } from '../core/online';
import { conectarOnline, onlineAtual, sincronizarOnline, type ResultadoSync } from '../core/sincronia';
import { toast } from './feedback';

const chegaram = (n: number) => (n === 1 ? '1 devocional novo chegou.' : `${n} devocionais novos chegaram.`);

/** Confere os devocionais online. Automático: só avisa se chegou algo. Manual: sempre diz o resultado. */
export async function atualizarOnline(manual = false): Promise<ResultadoSync | null> {
  const p = sincronizarOnline(manual);
  if (!p) return null;
  const r = await p;
  if (r.ok && r.novos) toast(chegaram(r.novos));
  else if (manual) toast(r.ok ? 'Tudo em dia: nenhum devocional novo.' : r.erro, r.ok ? 'ok' : 'erro');
  return r;
}

/** Liga o app aos devocionais online do editor (link do editor ou pacote importado). */
export async function conectar(gist: string, aviso = true) {
  const jaEra = onlineAtual()?.gist === gist;
  if (!jaEra) await conectarOnline(gist);
  const r = await sincronizarOnline(true);
  if (!aviso || !r) return;
  if (!r.ok) toast(jaEra ? r.erro : `Conectado, mas: ${r.erro}`, 'erro');
  else if (r.novos) toast(`${jaEra ? '' : 'Conectado! '}${chegaram(r.novos)}`);
  else toast(jaEra ? 'Já estava conectado. Tudo em dia.' : 'Conectado! Os próximos devocionais chegam sozinhos.');
}

/** Link `devocional://conectar?gist=...` aberto pelo editor. */
export async function abrirLink(url: string) {
  const gist = gistDoLink(url);
  if (gist) await conectar(gist);
}
