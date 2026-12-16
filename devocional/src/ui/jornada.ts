/** "Sua jornada": calendário do mês com os dias de estudo (devocional e lição), sequência, total do mês e recorde. */
import { datesOfMonth, fromISO, MESES, type ISODate } from '../core/dates';
import { calcularSequencia, contarLidos, diaCompleto, maiorSequencia, STATUS_LABEL, statusAtividade, type StatusDia } from '../core/reading';
import { licaoEstudada, licaoNoPrazo, state } from '../core/state';
import { icons } from './icons';

export interface MesVisto {
  ano: number;
  mes: number; // 1-12
}

export const mesDe = (d: ISODate): MesVisto => ({ ano: Number(d.slice(0, 4)), mes: Number(d.slice(5, 7)) });
const chave = (m: MesVisto) => m.ano * 12 + (m.mes - 1);
const deChave = (k: number): MesVisto => ({ ano: Math.floor(k / 12), mes: (k % 12) + 1 });

/** Mês da primeira leitura (limite para voltar no calendário); no máximo 24 meses atrás. */
export function primeiroMes(hoje: ISODate): MesVisto {
  const atual = chave(mesDe(hoje));
  const dias = [...Object.keys(state.leituras).filter((d) => state.leituras[d]?.lido), ...licaoEstudada()].sort();
  const k = dias.length ? chave(mesDe(dias[0])) : atual;
  return deChave(Math.max(Math.min(k, atual), atual - 24));
}

export function mudarMes(m: MesVisto, delta: number, hoje: ISODate): MesVisto {
  const k = chave(m) + delta;
  return deChave(Math.min(Math.max(k, chave(primeiroMes(hoje))), chave(mesDe(hoje))));
}

const lidoNoDia = (st: StatusDia) => st === 'prazo';

export function jornadaHTML(hoje: ISODate, visto: MesVisto, animar = true): string {
  const dias = datesOfMonth(visto.ano, visto.mes);
  const prazo = licaoNoPrazo();
  const sts = dias.map((d) => statusAtividade(d, hoje, state.leituras, prazo, licaoEstudada()));
  const offset = fromISO(dias[0]).getDay();
  const cel: string[] = Array.from({ length: offset }, () => '<span class="jn-d vazio" aria-hidden="true"></span>');
  dias.forEach((d, i) => {
    const st = sts[i];
    const col = (offset + i) % 7;
    const ant = i > 0 && col !== 0 && lidoNoDia(sts[i - 1]);
    const prox = i < dias.length - 1 && col !== 6 && lidoNoDia(sts[i + 1]);
    const faixa = lidoNoDia(st) && (ant || prox) ? ` faixa${ant ? '' : ' ini'}${prox ? '' : ' fim'}` : '';
    const n = i + 1;
    const completo = diaCompleto(d, state.leituras, prazo);
    const rotulo = `${n} de ${MESES[visto.mes - 1]}: ${st === 'futuro' ? 'ainda não chegou' : completo ? 'dia completo' : STATUS_LABEL[st]}`;
    cel.push(
      `<button type="button" class="jn-d ${st}${faixa}${completo ? ' completo' : ''}${d === hoje ? ' hoje' : ''}" data-dia="${d}" style="--i:${i}" aria-label="${rotulo}"><span>${n}</span></button>`,
    );
  });

  const seq = calcularSequencia(state.leituras, hoje, prazo);
  const recorde = Math.max(maiorSequencia(state.leituras, prazo), seq);
  const { lidos, passados } = contarLidos(dias, hoje, state.leituras, licaoEstudada());
  const primeiro = chave(visto) <= chave(primeiroMes(hoje));
  const ultimo = chave(visto) >= chave(mesDe(hoje));
  const anoTxt = visto.ano !== mesDe(hoje).ano ? ` ${visto.ano}` : '';

  return `
    <div class="jn-head">
      <h3>Sua jornada</h3>
      <div class="jn-mes">
        <button type="button" class="icon-btn" data-mes="-1" ${primeiro ? 'disabled' : ''} aria-label="Mês anterior">${icons.chevronLeft}</button>
        <span class="jn-mes-nome" aria-live="polite">${MESES[visto.mes - 1]}${anoTxt}</span>
        <button type="button" class="icon-btn" data-mes="1" ${ultimo ? 'disabled' : ''} aria-label="Próximo mês">${icons.chevronRight}</button>
      </div>
    </div>
    <div class="jn-resumo">
      <div><strong class="jn-fogo">${icons.flame}${seq}</strong><small>${seq === 1 ? 'seguido' : 'seguidos'}</small></div>
      <div><strong>${lidos}<em>/${passados}</em></strong><small>no mês</small></div>
      <div><strong>${recorde}</strong><small>recorde</small></div>
    </div>
    <div class="jn-sem" aria-hidden="true"><span>D</span><span>S</span><span>T</span><span>Q</span><span>Q</span><span>S</span><span>S</span></div>
    <div class="jn-grade${animar ? ' anima' : ''}">${cel.join('')}</div>
    <div class="jn-leg" aria-hidden="true">
      <span><i class="l1"></i>No dia</span><span><i class="l4"></i>Dia completo</span><span><i class="l2"></i>Depois</span><span><i class="l3"></i>Não lido</span>
    </div>`;
}
