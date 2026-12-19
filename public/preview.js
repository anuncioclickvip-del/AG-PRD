export function renderizarPreviewTelas(container, estado) {
  const modulos = estado.blocosAprovados.map((b) => `
    <div class="mock-block">
      <strong>${b.titulo}</strong><br />
      <span>${b.opcoesSelecionadas.slice(0, 3).join(" • ")}</span>
    </div>
  `).join("");

  container.innerHTML = `
    <div class="mock-phone" style="border-color: ${estado.corPreview};">
      <div class="mock-header" style="background: ${estado.corPreview};"></div>
      <div class="mock-block"><strong>Ideia:</strong> ${estado.ideiaInicial.slice(0, 60)}...</div>
      ${modulos || '<div class="mock-block">As próximas telas aparecerão conforme você avançar.</div>'}
    </div>
  `;
}
