import { CREDITO_BIBLIA } from '../core/biblia';
import { setTema, state, type Tema } from '../core/state';
import { exportarHistorico, importarPacote, restaurarBackup } from './backup-ui';
import { icons } from './icons';
import { onlineAtual, quandoVerificou } from '../core/sincronia';
import { atualizarOnline } from './online-ui';
import { atualizarCpb } from './cpb-ui';
import { quandoConferiuCpb } from '../core/cpb-sync';
import { abrirNome } from './nome';
import { aplicarTema } from './theme';

const TEMAS: { id: Tema; label: string }[] = [
  { id: 'claro', label: 'Claro' },
  { id: 'escuro', label: 'Escuro' },
  { id: 'auto', label: 'Auto' },
];

let raiz: HTMLElement;
let aberto = false;
let focoAnterior: HTMLElement | null = null;

export const menuAberto = () => aberto;

export function montarMenu(): HTMLElement {
  raiz = document.createElement('div');
  raiz.className = 'drawer-root';
  raiz.innerHTML = `
    <div class="drawer-backdrop" data-close></div>
    <aside class="drawer" role="dialog" aria-modal="true" aria-label="Menu" tabindex="-1">
      <div class="drawer-head">
        <h2>Menu</h2>
        <button type="button" class="icon-btn" data-close aria-label="Fechar menu">${icons.close}</button>
      </div>

      <div class="drawer-list drawer-perfil">
        <button type="button" class="drawer-item" data-acao="nome">${icons.user}<span>Seu nome<small class="drawer-sub" data-nome-sub></small></span></button>
      </div>

      <p class="drawer-label" id="lbl-tema">Tema</p>
      <div class="segmented" role="radiogroup" aria-labelledby="lbl-tema">
        ${TEMAS.map(
          (t) => `<button type="button" role="radio" data-tema="${t.id}">${t.label}</button>`,
        ).join('')}
      </div>

      <p class="drawer-label">Conteúdo</p>
      <div class="drawer-list">
        <button type="button" class="drawer-item" data-acao="cpb">${icons.download}<span>Devocionais da CPB<small class="drawer-sub" data-cpb-sub></small></span></button>
        <button type="button" class="drawer-item" data-acao="online" hidden>${icons.restore}<span>Atualizar devocionais<small class="drawer-sub" data-online-sub></small></span></button>
        <button type="button" class="drawer-item" data-acao="importar">${icons.book}<span>Importar devocionais</span></button>
      </div>

      <p class="drawer-label">Dados</p>
      <div class="drawer-list">
        <button type="button" class="drawer-item" data-acao="exportar">${icons.share}<span>Exportar histórico</span></button>
        <button type="button" class="drawer-item" data-acao="restaurar">${icons.restore}<span>Restaurar backup</span></button>
      </div>

      <p class="drawer-label">Sobre o app</p>
      <div class="drawer-about">
        ${icons.info}
        <div>
          <strong>Devocional</strong>
          <span>Versão ${__APP_VERSION__} · uso pessoal, funciona offline</span>
          <span class="about-credit">Texto bíblico: ${CREDITO_BIBLIA}</span>
        </div>
      </div>
    </aside>`;

  raiz.addEventListener('click', async (e) => {
    const t = e.target as HTMLElement;
    if (t.closest('[data-close]')) return fecharMenu();
    const tema = t.closest<HTMLElement>('[data-tema]');
    if (tema) {
      await setTema(tema.dataset.tema as Tema);
      aplicarTema();
      sincronizar();
      return;
    }
    const acao = t.closest<HTMLElement>('[data-acao]')?.dataset.acao;
    if (acao === 'exportar') {
      fecharMenu();
      await exportarHistorico();
    } else if (acao === 'nome') {
      fecharMenu();
      abrirNome();
    } else if (acao === 'cpb') {
      fecharMenu();
      await atualizarCpb(true);
    } else if (acao === 'online') {
      fecharMenu();
      await atualizarOnline(true);
    } else if (acao === 'importar') {
      fecharMenu();
      importarPacote();
    } else if (acao === 'restaurar') {
      fecharMenu();
      restaurarBackup();
    }
  });
  document.addEventListener('keydown', (e) => {
    if (aberto && e.key === 'Escape') fecharMenu();
  });
  return raiz;
}

function sincronizar() {
  raiz.querySelector('[data-nome-sub]')!.textContent = state.nome || 'Toque para escolher como ser chamado';
  const meta = state.cpbMeta[state.publico === 'jovem' ? 'jovem' : 'adulto'];
  raiz.querySelector('[data-cpb-sub]')!.textContent = [
    meta?.livro,
    meta?.erro && meta.dia === state.hoje ? 'não conseguiu baixar · toque para tentar' : quandoConferiuCpb(),
  ]
    .filter(Boolean)
    .join(' · ');
  const on = onlineAtual();
  const item = raiz.querySelector<HTMLElement>('[data-acao="online"]')!;
  item.hidden = !on;
  if (on) raiz.querySelector('[data-online-sub]')!.textContent = `Online · ${quandoVerificou()}`;
  raiz.querySelectorAll<HTMLElement>('[data-tema]').forEach((b) => {
    const on = b.dataset.tema === state.tema;
    b.classList.toggle('active', on);
    b.setAttribute('aria-checked', String(on));
  });
}

export function abrirMenu() {
  if (aberto) return;
  aberto = true;
  focoAnterior = document.activeElement as HTMLElement | null;
  sincronizar();
  raiz.classList.add('open');
  document.body.classList.add('no-scroll');
  raiz.querySelector<HTMLElement>('.drawer')?.focus();
}

export function fecharMenu() {
  if (!aberto) return;
  aberto = false;
  raiz.classList.remove('open');
  document.body.classList.remove('no-scroll');
  focoAnterior?.focus?.();
}
