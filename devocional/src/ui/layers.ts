// Camadas temporárias (ex.: folha de grifo) que o botão voltar do Android deve fechar primeiro.
type Fechar = () => void;
const pilha: Fechar[] = [];

export function registrarCamada(fechar: Fechar): () => void {
  pilha.push(fechar);
  return () => {
    const i = pilha.lastIndexOf(fechar);
    if (i >= 0) pilha.splice(i, 1);
  };
}

/** Fecha a camada mais recente. Retorna true se havia alguma. */
export function fecharCamadaTopo(): boolean {
  const f = pilha.pop();
  if (!f) return false;
  f();
  return true;
}
