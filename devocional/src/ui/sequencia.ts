/** Toque no foguinho: a sequência, os dias da semana e o recorde (inspirado no Duolingo). Conta devocional e lição. */
import {
  ativoNoPrazo,
  calcularSequencia,
  diaCompleto,
  lidoNoPrazo,
  maiorSequencia,
  semanaDe,
  statusAtividade,
} from '../core/reading';
import { chaveEstudo } from '../core/licao';
import { licaoEstudada, licaoNoPrazo, state } from '../core/state';
import { esc } from './dom';
import { abrirFolha } from './folha';
import { icons } from './icons';
import { abrirDoInicio, irPara } from './router';
import { semanaAtual } from './licao/comum';

const LETRAS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
const NOMES = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];

/** Chama grande em degradê (a mesma do ícone do app). */
export const CHAMA_GRANDE = `<svg viewBox="0 0 120 120" aria-hidden="true">
  <defs>
    <linearGradient id="chama-ext" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f7c25e"/><stop offset=".6" stop-color="#e8912e"/><stop offset="1" stop-color="#d9692a"/></linearGradient>
    <linearGradient id="chama-int" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff4d6"/><stop offset="1" stop-color="#ffd27a"/></linearGradient>
  </defs>
  <g class="chama-ext"><path d="M60 112c-22 0-37-14-37-34 0-16 9-27 18-36 2 9 6 15 12 18-2-19 7-36 21-47 2 15 9 24 17 34 6 8 11 17 11 30 0 20-19 35-42 35z" fill="url(#chama-ext)"/></g>
  <g class="chama-int"><path d="M60 108c-10 0-17-7-17-16 0-8 5-13 9-17 1 5 3 8 6 9-1-9 3-17 10-22 1 7 4 11 8 16 3 4 5 8 5 14 0 9-9 16-21 16z" fill="url(#chama-int)"/></g>
</svg>`;

function mensagem(seq: number, aceso: boolean, recorde: number, dev: boolean, lic: boolean): string {
  if (!aceso && seq === 0) return 'Leia o devocional ou estude a lição de hoje para acender a chama.';
  if (!aceso) return 'Leia o devocional ou estude a lição de hoje para não deixar a chama apagar!';
  if (dev && lic) return seq > 1 && seq >= recorde ? 'Dia completo e novo recorde! Volte amanhã para manter a chama acesa.' : 'Dia completo! Devocional e lição em dia.';
  if (seq === 1) return dev ? 'A chama acendeu! Estude também a lição e faça um dia completo.' : 'A chama acendeu! Leia também o devocional e faça um dia completo.';
  if (seq >= recorde) return 'Novo recorde! Volte amanhã para manter a chama acesa.';
  return dev ? 'Você já leu o devocional. Estude também a lição e faça um dia completo!' : 'Você já estudou a lição hoje. Leia também o devocional e faça um dia completo!';
}

const FLAMINHA =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 21c-3.9 0-6.5-2.6-6.5-6.2 0-2.8 1.7-4.7 3.2-6.3.3 1.6 1.1 2.7 2.2 3.2-.3-3.3 1.2-6.3 3.6-8.2.3 2.6 1.6 4.3 3 6 1.1 1.4 1.9 3 1.9 5.2C19.4 18.4 16 21 12 21z"/></svg>';

let abrindo = false;

export async function abrirSequencia() {
  if (abrindo) return;
  abrindo = true;
  try {
    await montarSequencia();
  } finally {
    abrindo = false;
  }
}

async function montarSequencia() {
  const hoje = state.hoje;
  const prazo = licaoNoPrazo();
  const qualquer = licaoEstudada();
  const seq = calcularSequencia(state.leituras, hoje, prazo);
  const aceso = ativoNoPrazo(hoje, state.leituras, prazo);
  const recorde = Math.max(maiorSequencia(state.leituras, prazo), seq);
  const dev = lidoNoPrazo(hoje, state.leituras);
  const lic = prazo.has(hoje);
  const semana = semanaDe(hoje);
  const passados = semana.filter((d) => d <= hoje);
  const devSemana = passados.filter((d) => state.leituras[d]?.lido).length;
  const licSemana = passados.filter((d) => qualquer.has(d)).length;
  const completos = passados.filter((d) => diaCompleto(d, state.leituras, prazo)).length;
  const ativos = passados.filter((d) => ativoNoPrazo(d, state.leituras, prazo)).length;

  // estudo de hoje (para o botão "Estudar a lição"); sem internet e sem cópia, o botão não aparece
  // (no máximo 300 ms de espera: o foguinho tem que abrir na hora)
  const sem = await Promise.race([
    semanaAtual(state.edicao, hoje).catch(() => null),
    new Promise<null>((ok) => setTimeout(() => ok(null), 300)),
  ]);
  const estudoHoje = sem?.hoje && !state.estudos[chaveEstudo(sem.tri.id, sem.licao.id, sem.hoje.id)] ? sem : null;

  const bolas = semana
    .map((d, i) => {
      const st = statusAtividade(d, hoje, state.leituras, prazo, qualquer);
      const ehHoje = d === hoje;
      const completo = diaCompleto(d, state.leituras, prazo);
      const cls = completo
        ? 'duplo'
        : st === 'prazo'
          ? 'lido'
          : st === 'atrasado'
            ? 'atras'
            : st === 'futuro'
              ? 'futuro'
              : ehHoje
                ? 'vazio'
                : 'perdido';
      const desc = completo
        ? 'devocional e lição'
        : st === 'prazo'
          ? 'estudou no dia'
          : st === 'atrasado'
            ? 'estudou depois'
            : st === 'futuro'
              ? 'ainda não chegou'
              : 'sem estudo';
      return `<div class="sem-dia" style="--i:${i}">
        <b class="${ehHoje ? 'hoje' : ''}">${LETRAS[i]}</b>
        <span class="bola ${cls}${ehHoje ? ' hoje' : ''}" role="img" aria-label="${NOMES[i]}${ehHoje ? ' (hoje)' : ''}: ${desc}">${
          completo ? FLAMINHA : st === 'prazo' || st === 'atrasado' ? icons.check : ''
        }</span>
      </div>`;
    })
    .join('');

  const botoes: string[] = [];
  if (!dev) botoes.push(`<button type="button" class="btn btn-primary btn-block" data-ler-hoje>Ler o devocional de hoje ${icons.arrowRight}</button>`);
  if (!lic && estudoHoje)
    botoes.push(`<button type="button" class="btn ${dev ? 'btn-primary' : 'btn-secondary'} btn-block" data-estudar-hoje>Estudar a lição de hoje ${dev ? icons.arrowRight : ''}</button>`);
  if (!botoes.length) botoes.push('<button type="button" class="btn btn-primary btn-block" data-folha-fechar>Continuar</button>');
  else if (!aceso) botoes.push('<button type="button" class="btn btn-ghost btn-block" data-folha-fechar>Agora não</button>');

  abrirFolha({
    rotulo: 'Sua sequência',
    html: `
      <div class="seq-topo ${aceso ? 'acesa' : 'apagada'}">
        <div class="chama-g">${CHAMA_GRANDE}</div>
        <div class="seq-n">${seq}</div>
        <p class="seq-l">${seq === 1 ? 'dia seguido' : 'dias seguidos'}${aceso && seq > 0 ? '!' : ''}</p>
        <p class="seq-msg">${esc(mensagem(seq, aceso, recorde, dev, lic))}</p>
      </div>
      <div class="semana">
        <div class="semana-dias">${bolas}</div>
        <div class="semana-rodape"><span>Esta semana</span><strong>${
          completos ? `${completos} ${completos === 1 ? 'dia completo' : 'dias completos'}` : `${ativos} ${ativos === 1 ? 'dia aceso' : 'dias acesos'}`
        }</strong></div>
        <div class="seq-leg" aria-hidden="true"><span><i></i>Devocional ou lição</span><span><i class="d"></i>Os dois: dia completo</span></div>
      </div>
      <div class="seq-stats">
        <div class="seq-stat"><span class="ic">${icons.book}</span><div><strong>${devSemana} de ${passados.length}</strong><small>devocionais na semana</small></div></div>
        <div class="seq-stat"><span class="ic">${icons.licao}</span><div><strong>${licSemana} de ${passados.length}</strong><small>dias de lição na semana</small></div></div>
      </div>
      <p class="seq-recorde">${icons.trophy}<span>Seu recorde: <b>${recorde} ${recorde === 1 ? 'dia' : 'dias'}</b></span></p>
      ${botoes.join('')}`,
    aoClicar(t, f) {
      if (t.closest('[data-ler-hoje]')) {
        f.fechar();
        irPara({ nome: 'ler', data: state.hoje });
      } else if (t.closest('[data-estudar-hoje]') && estudoHoje?.hoje) {
        f.fechar();
        abrirDoInicio({ nome: 'estudo', q: estudoHoje.tri.id, l: estudoHoje.licao.id, d: estudoHoje.hoje.id });
      }
    },
  });
}
