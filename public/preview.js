// Cria um elemento com texto puro: nada que venha da pessoa ou da IA vira HTML.
export function criarElemento(tag, classe, texto) {
  const el = document.createElement(tag);
  if (classe) el.className = classe;
  if (texto !== undefined) el.textContent = texto;
  return el;
}

function criarModulo(titulo, texto) {
  const bloco = criarElemento("div", "mock-block");
  bloco.append(criarElemento("strong", "", titulo));
  if (texto) bloco.append(criarElemento("br"), criarElemento("span", "", texto));
  return bloco;
}

export function renderizarPreviewTelas(container, estado) {
  // Vale a última cor e o último tema aprovados; sem aprovação, o padrão do projeto.
  const cor = estado.blocosAprovados.findLast((b) => b.cor)?.cor || estado.corPreview;
  const tema = estado.blocosAprovados.findLast((b) => b.tema)?.tema || estado.temaPreview;
  const ideia = estado.ideiaInicial;

  const celular = criarElemento("div", "mock-phone");
  celular.dataset.theme = tema;
  celular.style.borderColor = cor;

  const topo = criarElemento("div", "mock-header");
  topo.style.background = cor;

  celular.append(topo, criarModulo("Ideia:", ideia.length > 60 ? `${ideia.slice(0, 60)}...` : ideia));

  if (estado.blocosAprovados.length) {
    estado.blocosAprovados.forEach((b) => {
      celular.append(criarModulo(b.titulo, b.opcoesSelecionadas.slice(0, 3).join(" • ") || b.sugestaoUsuario));
    });
  } else {
    celular.append(criarElemento("div", "mock-block", "As próximas telas aparecerão conforme você avançar."));
  }

  container.replaceChildren(celular);
}
