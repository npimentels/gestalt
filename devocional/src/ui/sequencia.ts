/** Toque no foguinho: a sequência, os dias da semana e o recorde (inspirado no Duolingo). */
import { MESES } from '../core/dates';
import {
  calcularSequencia,
  contarLidos,
  lidoNoPrazo,
  maiorSequencia,
  semanaDe,
  statusDoDia,
} from '../core/reading';
import { datesOfMonth } from '../core/dates';
import { state } from '../core/state';
import { esc } from './dom';
import { abrirFolha } from './folha';
import { icons } from './icons';
import { irPara } from './router';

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

function mensagem(seq: number, aceso: boolean, recorde: number): string {
  if (!aceso && seq === 0) return 'Leia o devocional de hoje para acender a chama.';
  if (!aceso) return 'Leia o devocional de hoje para não deixar a chama apagar!';
  if (seq === 1) return 'A chama acendeu! Volte amanhã para começar a sequência.';
  if (seq >= recorde) return 'Novo recorde! Volte amanhã para manter a chama acesa.';
  return 'Você já leu hoje. Volte amanhã para manter a chama acesa.';
}

export function abrirSequencia() {
  const hoje = state.hoje;
  const seq = calcularSequencia(state.leituras, hoje);
  const aceso = lidoNoPrazo(hoje, state.leituras);
  const recorde = Math.max(maiorSequencia(state.leituras), seq);
  const semana = semanaDe(hoje);
  const { lidos } = contarLidos(semana, hoje, state.leituras);
  const [y, m] = hoje.split('-').map(Number);
  const mes = contarLidos(datesOfMonth(y, m), hoje, state.leituras);

  const bolas = semana
    .map((d, i) => {
      const st = statusDoDia(d, hoje, state.leituras);
      const ehHoje = d === hoje;
      const cls = st === 'prazo' ? 'lido' : st === 'atrasado' ? 'atras' : st === 'futuro' ? 'futuro' : ehHoje ? 'vazio' : 'perdido';
      const desc = st === 'prazo' ? 'lido' : st === 'atrasado' ? 'lido depois' : st === 'futuro' ? 'ainda não chegou' : 'não lido';
      return `<div class="sem-dia" style="--i:${i}">
        <b class="${ehHoje ? 'hoje' : ''}">${LETRAS[i]}</b>
        <span class="bola ${cls}${ehHoje ? ' hoje' : ''}" role="img" aria-label="${NOMES[i]}${ehHoje ? ' (hoje)' : ''}: ${desc}">${
          st === 'prazo' || st === 'atrasado' ? icons.check : ''
        }</span>
      </div>`;
    })
    .join('');

  abrirFolha({
    rotulo: 'Sua sequência',
    html: `
      <div class="seq-topo ${aceso ? 'acesa' : 'apagada'}">
        <div class="chama-g">${CHAMA_GRANDE}</div>
        <div class="seq-n">${seq}</div>
        <p class="seq-l">${seq === 1 ? 'dia seguido' : 'dias seguidos'}${aceso && seq > 0 ? '!' : ''}</p>
        <p class="seq-msg">${esc(mensagem(seq, aceso, recorde))}</p>
      </div>
      <div class="semana">
        <div class="semana-dias">${bolas}</div>
        <div class="semana-rodape"><span>Esta semana</span><strong>${lidos} ${lidos === 1 ? 'dia lido' : 'dias lidos'}</strong></div>
      </div>
      <div class="seq-stats">
        <div class="seq-stat"><span class="ic">${icons.trophy}</span><div><strong>${recorde} ${recorde === 1 ? 'dia' : 'dias'}</strong><small>seu recorde</small></div></div>
        <div class="seq-stat"><span class="ic">${icons.history}</span><div><strong>${mes.lidos} de ${mes.passados}</strong><small>em ${MESES[m - 1]}</small></div></div>
      </div>
      ${
        aceso
          ? '<button type="button" class="btn btn-primary btn-block" data-folha-fechar>Continuar</button>'
          : `<button type="button" class="btn btn-primary btn-block" data-ler-hoje>Ler o devocional de hoje ${icons.arrowRight}</button>
             <button type="button" class="btn btn-ghost btn-block" data-folha-fechar>Agora não</button>`
      }`,
    aoClicar(t, f) {
      if (t.closest('[data-ler-hoje]')) {
        f.fechar();
        irPara({ nome: 'ler', data: state.hoje });
      }
    },
  });
}
