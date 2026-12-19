import { criarEstadoInicial, salvarEstado, carregarEstado } from "./storage.js";
import { renderizarPreviewTelas } from "./preview.js";

const WORKER_URL = "https://SEU-WORKER.workers.dev";
let estado = carregarEstado();

const screenInput = document.getElementById("screen-input");
const screenWizard = document.getElementById("screen-wizard");
const opcoesContainer = document.getElementById("opcoes-container");
const prdLiveList = document.getElementById("prd-live-list");
const previewBox = document.getElementById("screen-preview-box");
const stepLabel = document.getElementById("step-label");
const progressFill = document.getElementById("progress-fill");

function atualizarBarra() {
  const pct = Math.round((estado.etapaAtual / estado.totalEtapas) * 100);
  stepLabel.textContent = `Etapa ${estado.etapaAtual} de ${estado.totalEtapas}`;
  progressFill.style.width = `${Math.min(pct, 100)}%`;
}

function renderizarPRD() {
  if (!estado.blocosAprovados.length) {
    prdLiveList.textContent = "Nenhum bloco aprovado ainda.";
    return;
  }
  prdLiveList.innerHTML = estado.blocosAprovados
    .map((b) => `
      <div class="mock-block">
        <strong>${b.titulo}</strong>
        <p class="muted">${b.resumoAprovado}</p>
      </div>
    `)
    .join("");
  renderizarPreviewTelas(previewBox, estado);
}

function renderizarPergunta(pergunta) {
  screenInput.classList.add("hidden");
  screenWizard.classList.remove("hidden");
  document.getElementById("resumo-anterior").textContent =
    pergunta.resumoDoQueJaFoiAprovado || "Início do mapeamento.";
  document.getElementById("pergunta-titulo").textContent = pergunta.titulo;
  document.getElementById("pergunta-texto").textContent = pergunta.pergunta;
  document.getElementById("sugestao-livre").value = "";

  opcoesContainer.innerHTML = pergunta.opcoes
    .map((opt) => `
      <label class="option-item">
        <input type="${pergunta.tipoSelecao === "unica" ? "radio" : "checkbox"}" name="opcao" value="${opt.label}" />
        <div>
          <strong>${opt.label}</strong>
          <div class="muted">${opt.descricao || ""}</div>
        </div>
      </label>
    `)
    .join("");

  atualizarBarra();
  renderizarPRD();
}

async function pedirProximoBloco() {
  const res = await fetch(WORKER_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ estado })
  });
  const data = await res.json();

  if (data.progresso?.concluido) {
    estado.status = "concluido";
    estado.prdFinalMarkdown = data.prdFinalMarkdown || "";
    salvarEstado(estado);
    opcoesContainer.innerHTML = `<pre style="white-space:pre-wrap;">${estado.prdFinalMarkdown}</pre>`;
    document.getElementById("pergunta-titulo").textContent = "PRD Completo Aprovado";
    document.getElementById("btn-proximo").classList.add("hidden");
    return;
  }

  estado.etapaAtual = data.progresso.etapaAtual;
  estado.totalEtapas = data.progresso.totalEtapas;
  estado.ultimaPergunta = data.moduloAtual;
  salvarEstado(estado);
  renderizarPergunta(data.moduloAtual);
}

document.getElementById("btn-iniciar").addEventListener("click", async () => {
  const ideia = document.getElementById("ideia-inicial").value.trim();
  if (!ideia) return;
  estado = criarEstadoInicial(ideia);
  salvarEstado(estado);
  await pedirProximoBloco();
});

document.getElementById("btn-proximo").addEventListener("click", async () => {
  const marcadas = [...document.querySelectorAll('input[name="opcao"]:checked')].map((i) => i.value);
  const sugestao = document.getElementById("sugestao-livre").value.trim();

  estado.blocosAprovados.push({
    id: estado.ultimaPergunta.id,
    titulo: estado.ultimaPergunta.titulo,
    opcoesSelecionadas: marcadas,
    sugestaoUsuario: sugestao,
    resumoAprovado: `${marcadas.join(", ")}${sugestao ? " | Obs: " + sugestao : ""}`
  });

  salvarEstado(estado);
  await pedirProximoBloco();
});

document.getElementById("btn-voltar").addEventListener("click", () => {
  if (!estado || !estado.blocosAprovados.length) return;
  estado.blocosAprovados.pop();
  estado.etapaAtual = Math.max(1, estado.etapaAtual - 1);
  salvarEstado(estado);
  renderizarPRD();
});

document.getElementById("btn-save-exit").addEventListener("click", () => {
  if (estado) salvarEstado(estado);
  alert("Progresso salvo. Ao voltar, você continua de onde parou.");
});

document.getElementById("btn-theme").addEventListener("click", () => {
  const html = document.documentElement;
  html.dataset.theme = html.dataset.theme === "dark" ? "light" : "dark";
});

document.querySelectorAll(".tab").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab").forEach((t) => t.classList.remove("active"));
    document.querySelectorAll(".tab-content").forEach((c) => c.classList.add("hidden"));
    btn.classList.add("active");
    document.getElementById(btn.dataset.tab).classList.remove("hidden");
  });
});

// Retomada automática se já existir rascunho salvo
if (estado && estado.ultimaPergunta && estado.status !== "concluido") {
  renderizarPergunta(estado.ultimaPergunta);
}
