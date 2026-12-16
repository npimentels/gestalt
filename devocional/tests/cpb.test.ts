import { describe, expect, it } from 'vitest';
import {
  blocoDiv,
  dataDoDia,
  decodificar,
  diaMesParaMMDD,
  lerAnoCpb,
  lerListagemCpb,
  lerPaginaCpb,
  linkDoDia,
  paginaConfere,
  separarVersiculo,
} from '../src/core/cpb';

// Páginas de exemplo com a mesma estrutura do site (texto inventado).
const pagina = (o: { semana?: string; dia?: string; titulo?: string; verso?: string; marca?: string; corpo?: string } = {}) => `
<html><body><main class="mdl-layout__content">
<div class="mdl-grid ">
  <div class="mdl-cell"><div class="descriptionText diaSemanaMeditacao">${o.semana ?? 'Quarta-feira'}</div></div>
  <div class="mdl-cell"><div class="descriptionText diaMesMeditacao">${o.dia ?? '16 de dezembro'}</div></div>
  <div class="divPrev mdl-cell"><a class="previousMeditacao" href="https://mais.cpb.com.br/?post_type=meditacao&#038;p=10"><button>navigate_before</button></a></div>
  <div class="mdl-cell">
    <div class="titleMeditacao"> <div class="mdl-typography--headline">${o.titulo ?? 'O caminho &#8220;certo&#8221;'}</div> </div>
    <div class="descriptionText versoBiblico"> ${o.verso ?? 'Ensina-me o caminho em que devo andar. Salmo 143:8'} </div>
    <div class="conteudoMeditacao">${
      o.corpo ??
      '<p class="p1"><span class="s1">E</span>ra uma vez um texto&nbsp;de teste.</p> <p class="p2">Segundo <em>parágrafo</em>.</p><p></p><p><iframe src="https://www.youtube.com/embed/x"></iframe></p>'
    }</div>
    <br><br> <a href="/${o.marca ?? 'devocional-jovem-ano'}" class="link-meditacao"><button class="botao-meditacao">Ler outras</button></a>
  </div>
</div></main></body></html>`;

describe('leitura das páginas da CPB', () => {
  it('decodifica entidades e acha blocos com divs aninhados', () => {
    expect(decodificar('&#8220;a&#8221; &amp; b&nbsp;c &#x2014; &foo;')).toBe('“a” & b c — &foo;');
    expect(blocoDiv('<div class="x a"><div>1</div><div>2</div></div><div>3</div>', 'a')).toBe('<div>1</div><div>2</div>');
    expect(blocoDiv('<div class="b">1</div>', 'a')).toBeNull();
  });

  it('lê a página de um devocional', () => {
    const p = lerPaginaCpb(pagina())!;
    expect(p).toEqual({
      dia: '12-16',
      semana: 'quarta-feira',
      titulo: 'O caminho “certo”',
      versiculo: 'Ensina-me o caminho em que devo andar.',
      referencia: 'Salmo 143:8',
      texto: 'Era uma vez um texto de teste.\n\nSegundo parágrafo.',
      marca: 'devocional-jovem-ano',
    });
  });

  it('título só em maiúsculas vira normal; página incompleta é recusada', () => {
    expect(lerPaginaCpb(pagina({ titulo: 'CUIDADO' }))!.titulo).toBe('Cuidado');
    expect(lerPaginaCpb(pagina({ corpo: '<p></p>' }))).toBeNull();
    expect(lerPaginaCpb(pagina({ dia: 'ontem' }))).toBeNull();
    expect(lerPaginaCpb('<html>404</html>')).toBeNull();
  });

  it('separa a referência do fim do versículo', () => {
    const casos: [string, string][] = [
      ['… e foi achado.” Lucas 15:31, 32', 'Lucas 15:31, 32'],
      ['Estejam sempre alegres. 1 Tessalonicenses 5:16', '1 Tessalonicenses 5:16'],
      ['… desprezo. Cântico dos Cânticos 8:6, 7', 'Cântico dos Cânticos 8:6, 7'],
      ['… os Profetas. Mateus 22:37-40', 'Mateus 22:37-40'],
      ['… à porta. Atos 12:13, 14.', 'Atos 12:13, 14'],
      ['… em tudo. Deuteronômio 12:13, 14, 18', 'Deuteronômio 12:13, 14, 18'],
      ['… pequena chama! Tiago 3:5, NTLH', 'Tiago 3:5, NTLH'],
    ];
    for (const [s, ref] of casos) expect(separarVersiculo(s).referencia).toBe(ref);
    expect(separarVersiculo('… e foi achado.” Lucas 15:31, 32').versiculo).toBe('… e foi achado.”');
    expect(separarVersiculo('Sem referência nenhuma')).toEqual({ versiculo: 'Sem referência nenhuma', referencia: '—' });
  });

  it('datas', () => {
    expect(diaMesParaMMDD('16 de dezembro')).toBe('12-16');
    expect(diaMesParaMMDD('01 de março')).toBe('03-01');
    expect(diaMesParaMMDD('16 de dezembrox')).toBeNull();
    expect(dataDoDia('12-17', '2026-12-16')).toBe('2026-12-17');
    expect(dataDoDia('01-02', '2026-12-16')).toBe('2027-01-02');
  });

  it('confere dia, dia da semana e livro', () => {
    const p = lerPaginaCpb(pagina())!; // quarta-feira, 16/12, jovem
    expect(paginaConfere(p, '2026-12-16', 'devocional-jovem-ano')).toBe(true);
    expect(paginaConfere(p, '2026-12-16', 'devocional-diario-ano')).toBe(false); // outro livro
    expect(paginaConfere(p, '2026-12-17', 'devocional-jovem-ano')).toBe(false); // outro dia
    expect(paginaConfere(p, '2027-12-16', 'devocional-jovem-ano')).toBe(false); // 16/12/2027 é quinta
  });

  it('lê a listagem e a página do ano', () => {
    const lista = `<h2 class="mdl-card__title-text" style="color:#444;">Fonte de Alegria</h2>
      <a href="https://mais.cpb.com.br/?post_type=meditacao&#038;p=67773" class="mdl-button"> Ler Devocional <i>chevron_right</i></a>`;
    expect(lerListagemCpb(lista)).toEqual({ id: 67773, livro: 'Fonte de Alegria' });
    expect(lerListagemCpb('<p>nada</p>')).toBeNull();

    const ano = `
      <a href="https://mais.cpb.com.br/meditacao/velho/">Qua 31/dez</a>
      <a href="https://mais.cpb.com.br/meditacao/um/"><span>Qui</span> 01/jan</a>
      <a href="https://mais.cpb.com.br/meditacao/quinze/">Ter 15/dez</a>
      <a href="https://mais.cpb.com.br/meditacao/novo/">Qui 31/dez</a>`;
    const links = lerAnoCpb(ano);
    expect(links).toHaveLength(4);
    expect(linkDoDia(links, '2026-12-15')).toBe('https://mais.cpb.com.br/meditacao/quinze/');
    // 31/12/2025 foi quarta; 31/12/2026 é quinta: pega o certo
    expect(linkDoDia(links, '2026-12-31')).toBe('https://mais.cpb.com.br/meditacao/novo/');
    expect(linkDoDia(links, '2026-01-01')).toBe('https://mais.cpb.com.br/meditacao/um/');
    expect(linkDoDia(links, '2026-12-14')).toBeNull();
  });
});
