/**
 * Texto da lição: o HTML vem da internet, então passa por uma lista branca de tags/atributos
 * antes de ir para a tela. Também transforma:
 *  - `<a class="verse" verse="...">` → botão que abre o trecho na nossa Bíblia;
 *  - `<p><code>pergunta</code></p>` → quadro "Para estudar";
 *  - links externos → abrem fora do app.
 */
import { esc } from '../dom';

const PERMITIDAS = new Set([
  'p', 'br', 'strong', 'b', 'em', 'i', 'u', 'sup', 'sub', 'h2', 'h3', 'h4', 'h5', 'ul', 'ol', 'li',
  'blockquote', 'code', 'a', 'img', 'hr', 'span', 'small', 'table', 'thead', 'tbody', 'tr', 'td', 'th',
]);
/** Removidas com todo o conteúdo. */
const PERIGOSAS = new Set(['script', 'style', 'iframe', 'object', 'embed', 'form', 'input', 'button', 'textarea', 'select', 'svg', 'math', 'template', 'link', 'meta']);

const ICONE_PERGUNTA =
  '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5V14M12 17h.01"/></svg>';

const ICONE_AMPLIAR =
  '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4h6v6M10 20H4v-6M20 4l-6.5 6.5M4 20l6.5-6.5"/></svg>';

const CHAVE_VERSO = /^[\w,-]{1,300}$/;

function limparNo(no: Node, doc: Document): Node | null {
  if (no.nodeType === Node.TEXT_NODE) return doc.createTextNode(no.textContent ?? '');
  if (no.nodeType !== Node.ELEMENT_NODE) return null;
  const el = no as Element;
  const tag = el.tagName.toLowerCase();
  if (PERIGOSAS.has(tag)) return null;

  const filhos = () => {
    const frag = doc.createDocumentFragment();
    el.childNodes.forEach((c) => {
      const n = limparNo(c, doc);
      if (n) frag.appendChild(n);
    });
    return frag;
  };

  if (!PERMITIDAS.has(tag)) return filhos(); // tag desconhecida: fica só o conteúdo

  if (tag === 'a') {
    const verso = el.getAttribute('verse');
    if (el.classList.contains('verse') && verso && CHAVE_VERSO.test(verso)) {
      // span (e não button) para quebrar a linha como texto comum e não soltar a pontuação seguinte
      const b = doc.createElement('span');
      b.setAttribute('role', 'button');
      b.tabIndex = 0;
      b.className = 'vs-ref';
      b.dataset.ref = verso;
      b.appendChild(filhos());
      return b;
    }
    const href = el.getAttribute('href') ?? '';
    if (/^https?:\/\//i.test(href)) {
      const a = doc.createElement('a');
      a.href = href;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.className = 'link-ext';
      a.appendChild(filhos());
      return a;
    }
    return filhos();
  }

  if (tag === 'img') {
    const src = el.getAttribute('src') ?? '';
    if (!/^https:\/\//i.test(src)) return null;
    const img = doc.createElement('img');
    img.src = src;
    img.alt = el.getAttribute('alt') ?? '';
    img.loading = 'lazy';
    img.decoding = 'async';
    img.className = 'licao-img';
    // tocar na imagem abre ela ampliada (ver ui/foto.ts)
    const caixa = doc.createElement('span');
    caixa.className = 'licao-foto';
    caixa.setAttribute('role', 'button');
    caixa.setAttribute('tabindex', '0');
    caixa.setAttribute('aria-label', 'Ampliar imagem');
    const ic = doc.createElement('span');
    ic.className = 'licao-foto-ic';
    ic.innerHTML = ICONE_AMPLIAR;
    caixa.append(img, ic);
    return caixa;
  }

  const novo = doc.createElement(tag);
  if (tag === 'ol') {
    const start = Number(el.getAttribute('start'));
    if (Number.isInteger(start) && start > 0 && start < 1000) novo.setAttribute('start', String(start));
  }
  novo.appendChild(filhos());
  return novo;
}

/** `<p><code>…</code></p>` (as perguntas da lição) vira o quadro "Para estudar". */
function destacarPerguntas(raiz: HTMLElement, doc: Document) {
  raiz.querySelectorAll('p').forEach((p) => {
    const filhos = [...p.childNodes].filter((n) => !(n.nodeType === Node.TEXT_NODE && !n.textContent?.trim()));
    if (filhos.length !== 1 || (filhos[0] as Element).tagName?.toLowerCase() !== 'code') return;
    const box = doc.createElement('div');
    box.className = 'pergunta';
    const rot = doc.createElement('b');
    rot.className = 'pergunta-rot';
    rot.dataset.fora = ''; // rótulo do app: fica fora do texto que pode ser grifado
    rot.innerHTML = `${ICONE_PERGUNTA} Para estudar`;
    const corpo = doc.createElement('div');
    corpo.append(...(filhos[0] as Element).childNodes);
    box.append(rot, corpo);
    p.replaceWith(box);
  });
  // "code" solto no meio do texto: só ênfase
  raiz.querySelectorAll('code').forEach((c) => {
    const em = doc.createElement('em');
    em.append(...c.childNodes);
    c.replaceWith(em);
  });
}

/** HTML seguro, pronto para `innerHTML`. */
export function htmlDaLicao(bruto: string): string {
  const doc = new DOMParser().parseFromString(`<body>${bruto}</body>`, 'text/html');
  const saida = document.createElement('div');
  doc.body.childNodes.forEach((n) => {
    const limpo = limparNo(n, document);
    if (limpo) saida.appendChild(limpo);
  });
  destacarPerguntas(saida, document);
  return saida.innerHTML || `<p>${esc('Este estudo está sem texto.')}</p>`;
}
