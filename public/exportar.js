// Saídas do PRD final: versão para impressão/PDF e compartilhamento.
import { criarElemento } from "./preview.js";

// **negrito** e `código`; o resto entra como texto puro.
function comInline(el, texto) {
  texto.split(/(\*\*[^*]+\*\*|`[^`]+`)/).forEach((parte) => {
    if (/^\*\*[^*]+\*\*$/.test(parte)) el.append(criarElemento("strong", "", parte.slice(2, -2)));
    else if (/^`[^`]+`$/.test(parte)) el.append(criarElemento("code", "", parte.slice(1, -1)));
    else if (parte) el.append(parte);
  });
  return el;
}

// Cobre o Markdown que o PRD usa: títulos, listas, linhas e parágrafos.
function montarDocumento(markdown) {
  const doc = document.createDocumentFragment();
  let lista = null;
  markdown.split(/\r?\n/).forEach((linha) => {
    const titulo = linha.match(/^\s*(#{1,6})\s+(.+)$/);
    const item = linha.match(/^(\s*)([-*+]|\d+[.)])\s+(.+)$/);
    if (item) {
      const tag = /\d/.test(item[2]) ? "ol" : "ul";
      const recuo = item[1].length >= 2;
      if (!lista || (!recuo && lista.localName !== tag)) {
        lista = criarElemento(tag);
        if (tag === "ol") lista.start = parseInt(item[2], 10);
        doc.append(lista);
      }
      const li = comInline(criarElemento("li", recuo ? "recuado" : ""), item[3]);
      lista.append(li);
      return;
    }
    if (!linha.trim()) return;
    lista = null;
    if (titulo) doc.append(comInline(criarElemento(`h${titulo[1].length}`), titulo[2]));
    else if (/^\s*([-*_])\1{2,}\s*$/.test(linha)) doc.append(criarElemento("hr"));
    else doc.append(comInline(criarElemento("p"), linha.trim()));
  });
  return doc;
}

const tituloOriginal = document.title;
const nomeDoDocumento = (estado) => `PRD - ${estado.ideiaInicial.replace(/\s+/g, " ").trim().slice(0, 50)}`;

// Só o PRD concluído usa o layout de impressão; nas outras telas nada muda.
export function ativarImpressao(obterEstado) {
  window.addEventListener("beforeprint", () => {
    const estado = obterEstado();
    const concluido = estado?.status === "concluido";
    document.body.classList.toggle("imprimir-prd", concluido);
    if (!concluido) return;
    document.getElementById("impressao").replaceChildren(montarDocumento(estado.prdFinalMarkdown));
    document.title = nomeDoDocumento(estado); // vira o nome sugerido do PDF
  });
  window.addEventListener("afterprint", () => { document.title = tituloOriginal; });
}

// Devolve "compartilhado", "cancelado" ou "copiado". Lança erro se nem copiar for possível.
export async function compartilhar(estado) {
  if (navigator.share) {
    try {
      await navigator.share({ title: nomeDoDocumento(estado), text: estado.prdFinalMarkdown });
      return "compartilhado";
    } catch (e) {
      if (e?.name === "AbortError") return "cancelado";
    }
  }
  await navigator.clipboard.writeText(estado.prdFinalMarkdown);
  return "copiado";
}
