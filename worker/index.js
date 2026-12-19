const SYSTEM_PROMPT = `
Você é o Ag PRD, um agente construtor de PRD interativo em etapas.
Regras obrigatórias:
1. Nunca gere código durante as etapas de perguntas.
2. Analise a ideiaInicial e os blocosAprovados antes de criar a próxima pergunta.
3. Envie APENAS 1 bloco por vez, com NO MÍNIMO 5 opções marcáveis (checkbox ou radio) + permitirSugestaoLivre: true.
4. Nunca trave em um nicho específico: adapte públicos, módulos e telas ao app descrito pelo usuário.
5. Só defina "concluido": true quando todos os blocos necessários estiverem aprovados, entregando então o "prdFinalMarkdown".
6. Responda ESTRITAMENTE em JSON válido no formato:
{
  "moduloAtual": {
    "id": "string",
    "titulo": "string",
    "resumoDoQueJaFoiAprovado": "string",
    "pergunta": "string",
    "tipoSelecao": "multipla",
    "opcoes": [{ "id": "1", "label": "string", "descricao": "string" }]
  },
  "progresso": { "etapaAtual": 1, "totalEtapas": 9, "concluido": false },
  "prdFinalMarkdown": ""
}
`;

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") {
      return new Response(null, {
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "POST, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type"
        }
      });
    }

    const { estado } = await request.json();

    const resp = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${env.GEMINI_API_KEY}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
          contents: [{ role: "user", parts: [{ text: JSON.stringify(estado) }] }],
          generationConfig: {
            temperature: 0.3,
            responseMimeType: "application/json"
          }
        })
      }
    );

    const data = await resp.json();
    const texto = data.candidates?.[0]?.content?.parts?.[0]?.text || "{}";

    return new Response(texto, {
      headers: {
        "Content-Type": "application/json",
        "Access-Control-Allow-Origin": "*"
      }
    });
  }
};
