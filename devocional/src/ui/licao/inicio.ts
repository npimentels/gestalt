/** Aba "Lição": trimestre em andamento (ou um trimestre antigo), a semana atual e as 13 lições. */
import {
  chaveEstudo,
  progressoLicao,
  EDICAO_GRUPO,
  EDICAO_LABEL,
  EDICOES,
  edicaoDoId,
  ehAuxiliar,
  licaoDeHoje,
  trimestreDeHoje,
  type DiaResumo,
  type Edicao,
  type LicaoCompleta,
  type TrimestreCompleto,
} from '../../core/licao';
import { fonteLicao } from '../../core/licao-fonte';
import { setEdicao, state, subscribe } from '../../core/state';
import { esc, reducedMotion } from '../dom';
import { icons } from '../icons';
import { irPara, rotaPai, voltar, type Rota } from '../router';
import type { View } from '../view';
import { avisoErroHTML, esqueletoHTML, faixaDatas, periodoCurto, rotuloDia } from './comum';
import { carregarCapas } from './imagens';
import { andamentoDownload, aoChegarNovidade, aoMudarDownload, prepararLicao } from './sincronizar';

const qtdEstudados = (prefixo: string) => Object.keys(state.estudos).filter((k) => k.startsWith(prefixo)).length;

export function diaLinhaHTML(q: string, l: string, d: DiaResumo, i: number): string {
  const hoje = state.hoje;
  const feito = !!state.estudos[chaveEstudo(q, l, d.id)];
  const aux = ehAuxiliar(d);
  const ehHoje = d.data === hoje;
  const futuro = !!d.data && d.data > hoje;
  const cls = aux ? 'aux' : feito ? 'ok' : ehHoje ? 'hoje' : futuro ? 'fut' : '';
  return `
    <button type="button" class="dia ${cls}" data-dia="${esc(d.id)}" data-l="${esc(l)}" style="--i:${i}"
      aria-label="${rotuloDia(d, i === 0)}: ${esc(d.titulo)}${feito ? ' (estudado)' : ''}">
      <span class="ck" aria-hidden="true">${feito ? icons.check : ''}</span>
      <span class="dt">
        <small>${rotuloDia(d, i === 0)}${ehHoje ? ' · hoje' : ''}</small>
        <span>${esc(d.titulo)}</span>
      </span>
      <span class="chev" aria-hidden="true">${icons.chevronRight}</span>
    </button>`;
}

export function diasHTML(q: string, lc: LicaoCompleta): string {
  return lc.dias.map((d, i) => diaLinhaHTML(q, lc.licao.id, d, i)).join('');
}

function corpoHTML(tc: TrimestreCompleto, semana: LicaoCompleta | null, ehAtual: boolean): string {
  const t = tc.trimestre;
  const hoje = state.hoje;
  const edicao = edicaoDoId(t.id) ?? 'adultos';
  const emAndamento = t.inicio <= hoje && hoje <= t.fim;
  const total = tc.licoes.length * 7;
  const feitos = qtdEstudados(`${t.id}/`);
  const atual = emAndamento ? licaoDeHoje(tc.licoes, hoje) : null;
  const nAtual = atual ? tc.licoes.indexOf(atual) + 1 : 0;
  // só na tela principal: lá o trimestre mostrado é o mais recente publicado
  const terminou = ehAtual && hoje > t.fim;

  const hero = `
    <div class="card tri">
      <img class="tri-capa" alt="" data-capa="${esc(t.capa)}" data-largura="360" style="--cor:${t.cor}">
      <div class="tri-b">
        <span class="tri-k">${EDICAO_GRUPO[edicao]}</span>
        <span class="tri-t">${esc(t.titulo)}</span>
        <span class="tri-m">${esc(periodoCurto(t))}</span>
        <div class="tri-p">
          <div class="barra" role="progressbar" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${feitos}"><i style="width:${total ? Math.round((feitos / total) * 100) : 0}%"></i></div>
          <small>${nAtual ? `Lição ${nAtual} de ${tc.licoes.length} · ` : ''}${feitos} de ${total} dias estudados</small>
        </div>
      </div>
    </div>`;

  let semanaHTML = '';
  if (semana) {
    const n = progressoLicao(state.estudos, t.id, semana.licao.id, semana.dias);
    semanaHTML = `
      <p class="sec-t">Esta semana</p>
      <div class="card semana-l">
        <div class="h"><b>Lição ${Number(semana.licao.id) || esc(semana.licao.id)}</b><small>${faixaDatas(semana.licao.inicio, semana.licao.fim)} · ${n} de 7</small></div>
        <button type="button" class="tt" data-licao="${esc(semana.licao.id)}">${esc(semana.licao.titulo)}</button>
        ${diasHTML(t.id, semana)}
      </div>`;
  } else if (terminou) {
    semanaHTML = `
      <div class="card ls-nota">${icons.info}<span>Este trimestre terminou. O próximo aparece aqui assim que for publicado.</span></div>`;
  }

  const lista = tc.licoes
    .map((l, i) => {
      const feitosL = qtdEstudados(`${t.id}/${l.id}/`);
      const fut = l.inicio > hoje;
      const cls = l === atual ? 'atual' : fut ? 'fut' : '';
      return `
        <button type="button" class="lic ${cls}" data-licao="${esc(l.id)}" style="--i:${i}">
          <span class="n">${String(i + 1).padStart(2, '0')}</span>
          <span class="b"><span>${esc(l.titulo)}</span><small>${faixaDatas(l.inicio, l.fim)}</small></span>
          <span class="pr ${feitosL >= 7 ? 'full' : ''}">${feitosL >= 7 ? icons.check : feitosL ? `${feitosL}/7` : ''}</span>
        </button>`;
    })
    .join('');

  return `
    ${hero}
    <div class="ls-baixando" data-baixando hidden></div>
    ${semanaHTML}
    <p class="sec-t">Lições do trimestre</p>
    <div class="card lista">${lista}</div>
    <p class="sec-t">Mais lições</p>
    <button type="button" class="card outros" data-trimestres>
      <span class="ic">${icons.archive}</span>
      <span>Trimestres anteriores<small>Lições de outros trimestres e anos</small></span>
      <span class="chev">${icons.chevronRight}</span>
    </button>`;
}

function segmentadoHTML(): string {
  return `<div class="segmented ls-seg" role="tablist" aria-label="Edição da lição">${EDICOES.map(
    (e) => `<button type="button" role="tab" data-edicao="${e}" class="${e === state.edicao ? 'active' : ''}" aria-selected="${e === state.edicao}">${EDICAO_LABEL[e]}</button>`,
  ).join('')}</div>`;
}

/** Tela do trimestre: `q` null = o trimestre em andamento da edição escolhida (raiz da aba). */
function telaTrimestre(qFixo: string | null): View {
  return {
    mount(el) {
      let ativo = true;
      let geracao = 0;
      const rota: Rota = qFixo ? { nome: 'trimestre', q: qFixo } : { nome: 'licao' };

      el.innerHTML = `
        <section class="screen ls enter">
          ${qFixo ? `<div class="ls-bar"><button type="button" class="icon-btn" data-back aria-label="Voltar">${icons.back}</button></div>` : ''}
          ${qFixo ? '' : `<h1 class="ls-h1">Escola Sabatina</h1>${segmentadoHTML()}`}
          <div class="ls-corpo" data-corpo>${esqueletoHTML(4)}</div>
        </section>`;
      const corpo = el.querySelector<HTMLElement>('[data-corpo]')!;

      const pintarAndamento = () => {
        const b = el.querySelector<HTMLElement>('[data-baixando]');
        if (!b) return;
        const a = andamentoDownload();
        const mostrar = !qFixo && a.baixando && a.total > 0;
        b.hidden = !mostrar;
        if (mostrar) {
          const pct = Math.round((a.feitos / a.total) * 100);
          b.innerHTML = `${icons.download}<span>Guardando o trimestre para ler sem internet</span><b>${pct}%</b>`;
        }
      };

      const render = async (comFade: boolean) => {
        const g = ++geracao;
        const hoje = state.hoje;
        const f = fonteLicao();
        let html: string;
        try {
          let tc: TrimestreCompleto | null;
          if (qFixo) tc = await f.trimestre(qFixo, false);
          else {
            const t = trimestreDeHoje(await f.trimestres(), state.edicao, hoje);
            tc = t ? await f.trimestre(t.id, t.inicio <= hoje && hoje <= t.fim) : null;
          }
          if (!tc) throw new Error('Nenhuma lição encontrada para esta edição.');
          const atual = tc.trimestre.inicio <= hoje && hoje <= tc.trimestre.fim ? licaoDeHoje(tc.licoes, hoje) : null;
          const semana = atual ? await f.licao(tc.trimestre.id, atual.id, true).catch(() => null) : null;
          html = corpoHTML(tc, semana, !qFixo);
        } catch (e) {
          html = avisoErroHTML(e);
        }
        if (!ativo || g !== geracao) return;
        corpo.innerHTML = html;
        if (comFade && !reducedMotion()) {
          corpo.classList.remove('ls-entra');
          void corpo.offsetWidth;
          corpo.classList.add('ls-entra');
        }
        carregarCapas(corpo);
        pintarAndamento();
      };

      const trocarEdicao = async (e: Edicao) => {
        el.querySelectorAll<HTMLElement>('[data-edicao]').forEach((b) => {
          const on = b.dataset.edicao === e;
          b.classList.toggle('active', on);
          b.setAttribute('aria-selected', String(on));
        });
        corpo.classList.add('ls-sai');
        await new Promise((r) => setTimeout(r, reducedMotion() ? 0 : 120));
        corpo.classList.remove('ls-sai');
        await render(true);
        void prepararLicao();
      };

      el.onclick = async (ev) => {
        const t = ev.target as HTMLElement;
        if (t.closest('[data-back]')) return voltar(rotaPai(rota) ?? { nome: 'licao' });
        const ed = t.closest<HTMLElement>('[data-edicao]')?.dataset.edicao as Edicao | undefined;
        if (ed) {
          if (ed !== state.edicao) await setEdicao(ed);
          return;
        }
        if (t.closest('[data-tentar]')) {
          corpo.innerHTML = esqueletoHTML(4);
          void prepararLicao(true);
          return void render(true);
        }
        if (t.closest('[data-trimestres]')) return irPara({ nome: 'trimestres' });
        const q = await qAtual();
        if (!q) return;
        const dia = t.closest<HTMLElement>('[data-dia]');
        if (dia) return irPara({ nome: 'estudo', q, l: dia.dataset.l!, d: dia.dataset.dia! });
        const lic = t.closest<HTMLElement>('[data-licao]')?.dataset.licao;
        if (lic) return irPara({ nome: 'semana', q, l: lic });
      };

      const qAtual = async () => {
        if (qFixo) return qFixo;
        try {
          return trimestreDeHoje(await fonteLicao().trimestres(), state.edicao, state.hoje)?.id ?? null;
        } catch {
          return null;
        }
      };

      let edicaoRender = state.edicao;
      let estudosRender = state.estudos;
      let hojeRender = state.hoje;
      const unsub = subscribe(() => {
        if (state.edicao !== edicaoRender) {
          edicaoRender = state.edicao;
          if (!qFixo) void trocarEdicao(state.edicao);
        } else if (state.estudos !== estudosRender || state.hoje !== hojeRender) {
          estudosRender = state.estudos;
          hojeRender = state.hoje;
          void render(false);
        }
      });
      const unsubD = aoMudarDownload(pintarAndamento);
      const unsubN = aoChegarNovidade(() => void render(false));

      void render(false);
      if (!qFixo) void prepararLicao();

      return () => {
        ativo = false;
        unsub();
        unsubD();
        unsubN();
        el.onclick = null;
      };
    },
  };
}

export const licaoView: View = telaTrimestre(null);
export const trimestreView = (q: string): View => telaTrimestre(q);
