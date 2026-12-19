const STORAGE_KEY = "ag_prd_estado_atual";

export function criarEstadoInicial(ideiaInicial) {
  return {
    ideiaInicial,
    etapaAtual: 0,
    totalEtapas: 9,
    status: "em_andamento",
    blocosAprovados: [],
    ultimaPergunta: null,
    temaPreview: "dark",
    corPreview: "#daa520",
    prdFinalMarkdown: "",
    atualizadoEm: new Date().toISOString()
  };
}

export function salvarEstado(estado) {
  estado.atualizadoEm = new Date().toISOString();
  localStorage.setItem(STORAGE_KEY, JSON.stringify(estado));
  // Ponto de integração com Firestore:
  // setDoc(doc(db, "projetos_prd", projetoId), estado, { merge: true });
}

export function carregarEstado() {
  try {
    const estado = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return estado && Array.isArray(estado.blocosAprovados) ? estado : null;
  } catch {
    return null; // rascunho corrompido ou armazenamento bloqueado: começa do zero
  }
}

export function limparEstado() {
  localStorage.removeItem(STORAGE_KEY);
}
