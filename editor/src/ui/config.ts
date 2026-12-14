import { PUBLICO_LABEL, PUBLICOS } from '../../../devocional/src/core/reading';
import { esc } from '../../../devocional/src/ui/dom';
import { confirmar, toast } from '../../../devocional/src/ui/feedback';
import { estado, processar, salvarConfig, zerarGasto } from '../core/editor';
import { custoEstimado, testarChave } from '../core/ia';
import type { Publico } from '../core/tipos';
import { ic } from './icones';
import { voltar } from './rotas';

const dolar = (v: number) => `US$ ${v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export function configView(el: HTMLElement) {
  el.innerHTML = `
    <div class="screen ed-form">
      <header class="ed-bar">
        <button type="button" class="icon-btn" data-acao="voltar" aria-label="Voltar">${ic.back}</button>
        <span class="ed-bar-t">Configurações</span>
      </header>

      <section class="card cfg">
        <h2 class="cfg-t">${ic.key}Chave da Anthropic</h2>
        <p class="muted">É ela que deixa o Claude ler as fotos. Fica guardada só neste celular.</p>
        <div class="chave-linha">
          <input name="chave" type="password" autocomplete="off" autocapitalize="off" spellcheck="false"
            placeholder="sk-ant-…" value="${esc(estado.config.chave)}" aria-label="Chave da API" />
          <button type="button" class="icon-btn" data-acao="mostrar" aria-label="Mostrar a chave">${ic.eye}</button>
        </div>
        <div class="cfg-acoes">
          <button type="button" class="btn btn-primary" data-acao="testar">Salvar e testar</button>
        </div>
        <p class="cfg-status" aria-live="polite"></p>
        <details class="ajuda">
          <summary>Como conseguir a chave</summary>
          <ol>
            <li>No navegador, entre em <strong>console.anthropic.com</strong> e crie sua conta.</li>
            <li>Em <strong>Billing</strong>, coloque créditos (US$ 5 já leem umas 50 fotos) e defina um <strong>limite de gasto</strong> mensal, para nunca passar do que você quer.</li>
            <li>Em <strong>API Keys</strong>, toque em <em>Create Key</em>, copie a chave (começa com <code>sk-ant-</code>) e cole aqui.</li>
          </ol>
          <p>As fotos vão para a Anthropic só para serem transcritas. A chave não sai deste celular, a não ser nos pedidos de leitura.</p>
        </details>
      </section>

      <section class="card cfg">
        <h2 class="cfg-t">Público padrão das fotos</h2>
        <div class="segmented" role="group" aria-label="Público">
          ${PUBLICOS.map((p) => `<button type="button" data-publico="${p}" class="${estado.config.publico === p ? 'active' : ''}" aria-pressed="${estado.config.publico === p}">${PUBLICO_LABEL[p]}</button>`).join('')}
        </div>
      </section>

      <section class="card cfg">
        <h2 class="cfg-t">Gasto estimado</h2>
        <p><strong class="gasto">${dolar(custoEstimado(estado.gasto))}</strong> <span class="muted">desde a última vez que zerou</span></p>
        <p class="muted">Conta aproximada feita aqui. O valor exato fica em console.anthropic.com › Billing.</p>
        <div class="cfg-acoes"><button type="button" class="btn btn-ghost" data-acao="zerar">Zerar a conta</button></div>
      </section>

      <p class="sobre muted">Devocional Editor ${__APP_VERSION__}</p>
    </div>`;

  const input = el.querySelector<HTMLInputElement>('[name=chave]')!;
  const status = el.querySelector<HTMLElement>('.cfg-status')!;

  const onClick = async (e: MouseEvent) => {
    const t = e.target as HTMLElement;
    const pub = t.closest<HTMLElement>('[data-publico]');
    if (pub) {
      await salvarConfig({ publico: pub.dataset.publico as Publico });
      el.querySelectorAll<HTMLElement>('[data-publico]').forEach((b) => {
        b.classList.toggle('active', b === pub);
        b.setAttribute('aria-pressed', String(b === pub));
      });
      return;
    }
    const b = t.closest<HTMLButtonElement>('[data-acao]');
    switch (b?.dataset.acao) {
      case 'voltar':
        return voltar();
      case 'mostrar':
        input.type = input.type === 'password' ? 'text' : 'password';
        return;
      case 'testar': {
        const chave = input.value.trim();
        input.value = chave;
        await salvarConfig({ chave });
        if (!chave) {
          status.className = 'cfg-status';
          status.textContent = 'Chave apagada.';
          return;
        }
        b.disabled = true;
        status.className = 'cfg-status';
        status.textContent = 'Testando…';
        try {
          await testarChave(chave);
          status.className = 'cfg-status ok';
          status.textContent = 'Chave funcionando. Pode adicionar as fotos!';
          estado.pausa = '';
          void processar();
        } catch (err) {
          status.className = 'cfg-status erro';
          status.textContent = (err as Error).message;
        } finally {
          b.disabled = false;
        }
        return;
      }
      case 'zerar':
        if (await confirmar({ titulo: 'Zerar a conta?', mensagem: 'O gasto estimado volta para zero. Não muda nada na sua conta da Anthropic.', ok: 'Zerar' })) {
          await zerarGasto();
          el.querySelector('.gasto')!.textContent = dolar(0);
          toast('Conta zerada.');
        }
        return;
    }
  };
  el.addEventListener('click', onClick);
  return () => el.removeEventListener('click', onClick);
}
