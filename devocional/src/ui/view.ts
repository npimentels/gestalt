export interface View {
  /** Monta a tela dentro de `el`. Retorna a função de limpeza. */
  mount(el: HTMLElement): () => void;
}
