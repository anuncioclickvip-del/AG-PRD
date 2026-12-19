import { criarEstadoInicial, salvarEstado, carregarEstado, limparEstado } from "./storage.js";
import { renderizarPreviewTelas, criarElemento } from "./preview.js";
import { ativarImpressao, compartilhar } from "./exportar.js";

// Endereço do worker publicado no Cloudflare.
const WORKER_URL = "https://ag-prd-worker.anuncioclickvip.workers.dev";
const TEMPO_LIMITE_MS = 150_000;

const $ = (id) => document.getElementById(id);

const screenInput = $("screen-input");
const screenWizard = $("screen-wizard");
const opcoesContainer = $("opcoes-container");
const sugestaoLivre = $("sugestao-livre");
const prdLiveList = $("prd-live-list");
const previewBox = $("screen-preview-box");
const previewInicial = previewBox.innerHTML;
const avisos = document.querySelectorAll("main .aviso");
const botoesDeFluxo = [$("btn-iniciar"), $("btn-proximo"), $("btn-voltar"), $("btn-novo"), $("btn-save-exit")];

let estado = carregarEstado();
let ocupado = false;

function mostrarAviso(texto = "", erro = false) {
  avisos.forEach((a) => {
    a.textContent = texto;
    a.classList.toggle("hidden", !texto);
    a.classList.toggle("aviso-erro", erro);
  });
}

function atualizarBarra() {
  const aprovados = estado?.blocosAprovados.length || 0;
  const total = estado?.totalEtapas || 1;
  const concluido = estado?.status === "concluido";
  $("step-label").textContent = !estado
    ? "Início"
    : concluido ? "PRD concluído" : `Etapa ${estado.etapaAtual} de ${total}`;
  $("progress-fill").style.width = `${concluido ? 100 : Math.min(Math.round((aprovados / total) * 100), 100)}%`;
}

function renderizarLateral() {
  if (!estado) {
    prdLiveList.textContent = "Nenhum bloco aprovado ainda.";
    previewBox.innerHTML = previewInicial; // conteúdo fixo do index.html
    return;
  }
  if (estado.blocosAprovados.length) {
    prdLiveList.replaceChildren(...estado.blocosAprovados.map((b) => {
      const bloco = criarElemento("div", "mock-block");
      bloco.append(criarElemento("strong", "", b.titulo), criarElemento("p", "muted", b.resumoAprovado));
      return bloco;
    }));
  } else {
    prdLiveList.textContent = "Nenhum bloco aprovado ainda.";
  }
  renderizarPreviewTelas(previewBox, estado);
}

function criarOpcao(opt, indice, tipoSelecao, marcada) {
  const label = criarElemento("label", "option-item");
  const input = criarElemento("input");
  input.type = tipoSelecao === "unica" ? "radio" : "checkbox";
  input.name = "opcao";
  input.value = String(indice);
  input.checked = marcada;

  const textos = criarElemento("div");
  textos.append(criarElemento("strong", "", opt.label), criarElemento("div", "muted", opt.descricao || ""));
  label.append(input, textos);
  return label;
}

function renderizarEntrada() {
  screenWizard.classList.add("hidden");
  screenInput.classList.remove("hidden");
}

function renderizarReferencias(exemplos = []) {
  $("referencias").classList.toggle("hidden", !exemplos.length);
  $("referencias-lista").replaceChildren(...exemplos.map((texto) => criarElemento("li", "", texto)));
}

function renderizarPergunta() {
  const pergunta = estado.ultimaPergunta;
  const rascunho = estado.rascunho || { marcadas: [], sugestao: "" };

  $("resumo-anterior").textContent = pergunta.resumoDoQueJaFoiAprovado || "Início do mapeamento.";
  $("pergunta-titulo").textContent = pergunta.titulo;
  $("pergunta-texto").textContent = pergunta.pergunta;
  sugestaoLivre.value = rascunho.sugestao;
  renderizarReferencias(pergunta.exemplosReferencia);
  opcoesContainer.replaceChildren(...pergunta.opcoes.map((opt, i) =>
    criarOpcao(opt, i, pergunta.tipoSelecao, rascunho.marcadas.includes(i))));
}

function renderizarConclusao() {
  renderizarReferencias();
  $("resumo-anterior").textContent = "Todas as etapas foram aprovadas.";
  $("pergunta-titulo").textContent = "PRD Completo Aprovado";
  $("pergunta-texto").textContent = "Copie ou baixe o documento. Para mudar a última resposta, use Voltar.";
  opcoesContainer.replaceChildren(criarElemento("pre", "prd-final", estado.prdFinalMarkdown));
}

function renderizar() {
  atualizarBarra();
  renderizarLateral();
  if (!estado?.ultimaPergunta) return renderizarEntrada();

  const concluido = estado.status === "concluido";
  screenInput.classList.add("hidden");
  screenWizard.classList.remove("hidden");
  $("campo-sugestao").classList.toggle("hidden", concluido);
  $("btn-proximo").classList.toggle("hidden", concluido);
  $("acoes-finais").classList.toggle("hidden", !concluido);
  if (concluido) renderizarConclusao();
  else renderizarPergunta();
}

async function chamarWorker(projeto) {
  let res;
  let data;
  try {
    res = await fetch(WORKER_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(TEMPO_LIMITE_MS),
      body: JSON.stringify({
        estado: {
          ideiaInicial: projeto.ideiaInicial,
          blocosAprovados: projeto.blocosAprovados.map(({ id, titulo, opcoesSelecionadas, sugestaoUsuario }) =>
            ({ id, titulo, opcoesSelecionadas, sugestaoUsuario }))
        }
      })
    });
    data = await res.json();
  } catch {
    throw new Error("Não foi possível falar com o servidor. Verifique a internet e tente de novo.");
  }

  if (!res.ok) throw new Error(data?.erro || "O servidor respondeu com erro. Tente de novo.");
  if (!data?.progresso || (!data.progresso.concluido && !data.moduloAtual?.opcoes)) {
    throw new Error("O servidor devolveu uma resposta inesperada. Tente de novo.");
  }
  return data;
}

function tentarSalvar() {
  try {
    if (estado) salvarEstado(estado);
    return true;
  } catch {
    mostrarAviso("O navegador não deixou salvar o progresso. Não feche esta página antes de terminar.", true);
    return false;
  }
}

// O projeto só substitui o estado atual depois que o servidor responde bem.
// Assim, uma falha não perde nem duplica respostas.
async function avancar(projeto) {
  if (ocupado) return;
  ocupado = true;
  botoesDeFluxo.forEach((b) => { b.disabled = true; });
  mostrarAviso("Analisando... isso pode levar alguns segundos.");

  try {
    const data = await chamarWorker(projeto);
    projeto.etapaAtual = data.progresso.etapaAtual;
    projeto.totalEtapas = data.progresso.totalEtapas;
    projeto.rascunho = null;
    if (data.progresso.concluido) {
      projeto.status = "concluido";
      projeto.prdFinalMarkdown = data.prdFinalMarkdown || "";
    } else {
      projeto.ultimaPergunta = data.moduloAtual;
    }
    estado = projeto;
    mostrarAviso();
    renderizar();
    tentarSalvar();
  } catch (e) {
    mostrarAviso(e.message, true);
  } finally {
    ocupado = false;
    botoesDeFluxo.forEach((b) => { b.disabled = false; });
  }
}

function lerResposta() {
  return {
    marcadas: [...opcoesContainer.querySelectorAll('input[name="opcao"]:checked')].map((i) => Number(i.value)),
    sugestao: sugestaoLivre.value.trim()
  };
}

$("btn-iniciar").addEventListener("click", () => {
  const ideia = $("ideia-inicial").value.trim();
  if (!ideia) return mostrarAviso("Descreva a sua ideia antes de enviar.", true);
  avancar(criarEstadoInicial(ideia));
});

$("btn-proximo").addEventListener("click", () => {
  const { marcadas, sugestao } = lerResposta();
  if (!marcadas.length && !sugestao) {
    return mostrarAviso("Marque pelo menos uma opção ou escreva uma sugestão.", true);
  }

  const pergunta = estado.ultimaPergunta;
  const escolhidas = marcadas.map((i) => pergunta.opcoes[i]);
  const opcoesSelecionadas = escolhidas.map((o) => o.label);
  const projeto = structuredClone(estado);
  projeto.blocosAprovados.push({
    id: pergunta.id,
    titulo: pergunta.titulo,
    opcoesSelecionadas,
    sugestaoUsuario: sugestao,
    resumoAprovado: [opcoesSelecionadas.join(", "), sugestao && `Obs: ${sugestao}`].filter(Boolean).join(" | "),
    cor: escolhidas.find((o) => o.cor)?.cor || null,
    tema: escolhidas.find((o) => o.tema)?.tema || null,
    // Guardados para o botão Voltar reabrir a pergunta como estava.
    pergunta,
    marcadas
  });
  avancar(projeto);
});

$("btn-voltar").addEventListener("click", () => {
  if (ocupado || !estado) return;
  mostrarAviso();

  const anterior = estado.blocosAprovados.pop();
  if (!anterior) {
    // Primeira pergunta: volta para a ideia, sem apagar o que está salvo.
    $("ideia-inicial").value = estado.ideiaInicial;
    return renderizarEntrada();
  }
  estado.status = "em_andamento";
  estado.prdFinalMarkdown = "";
  estado.etapaAtual = estado.blocosAprovados.length + 1;
  estado.ultimaPergunta = anterior.pergunta;
  estado.rascunho = { marcadas: anterior.marcadas, sugestao: anterior.sugestaoUsuario };
  renderizar();
  tentarSalvar();
});

$("btn-save-exit").addEventListener("click", () => {
  if (!estado) return mostrarAviso("Ainda não há progresso para salvar. Envie a sua ideia primeiro.");
  if (estado.status !== "concluido") estado.rascunho = lerResposta();
  if (tentarSalvar()) mostrarAviso("Progresso salvo neste navegador. Ao voltar, você continua de onde parou.");
});

$("btn-copiar").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(estado.prdFinalMarkdown);
    mostrarAviso("PRD copiado.");
  } catch {
    mostrarAviso("O navegador não permitiu copiar. Use o botão Baixar.", true);
  }
});

$("btn-baixar").addEventListener("click", () => {
  const url = URL.createObjectURL(new Blob([estado.prdFinalMarkdown], { type: "text/markdown;charset=utf-8" }));
  const link = criarElemento("a");
  link.href = url;
  link.download = "prd.md";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});

ativarImpressao(() => estado);

$("btn-pdf").addEventListener("click", () => {
  if (!window.print) return mostrarAviso("Este navegador não permite salvar em PDF. Use o botão Baixar.", true);
  mostrarAviso("Na janela de impressão, escolha \"Salvar como PDF\".");
  window.print();
});

$("btn-compartilhar").addEventListener("click", async () => {
  try {
    const resultado = await compartilhar(estado);
    mostrarAviso(resultado === "copiado" ? "Texto do PRD copiado. Agora é só colar onde quiser compartilhar." : "");
  } catch {
    mostrarAviso("O navegador não permitiu compartilhar nem copiar. Use o botão Baixar.", true);
  }
});

$("btn-novo").addEventListener("click", () => {
  if (!confirm("Começar outro projeto apaga o PRD atual deste navegador. Continuar?")) return;
  limparEstado();
  estado = null;
  $("ideia-inicial").value = "";
  mostrarAviso();
  renderizar();
});

$("btn-theme").addEventListener("click", () => {
  const html = document.documentElement;
  html.dataset.theme = html.dataset.theme === "dark" ? "light" : "dark";
});

document.querySelectorAll(".tab").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab").forEach((t) => t.classList.remove("active"));
    document.querySelectorAll(".tab-content").forEach((c) => c.classList.add("hidden"));
    btn.classList.add("active");
    $(btn.dataset.tab).classList.remove("hidden");
  });
});

// Retomada automática: pergunta em andamento ou PRD já concluído
renderizar();
