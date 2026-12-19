export const BLOCOS_MESTRE = [
  "publico_e_objetivo",
  "plataformas_e_acesso",
  "funcionalidades_centrais",
  "dados_regras_e_integracoes",
  "paineis_e_indicadores",
  "experiencia_telas_e_tema",
  "engajamento_e_notificacoes",
  "monetizacao_e_permissoes",
  "limites_seguranca_e_mvp"
];

// Etapas em que a IA mostra padrões de mercado para a pessoa comparar com a ideia dela.
export const BLOCOS_COM_REFERENCIA = ["funcionalidades_centrais", "experiencia_telas_e_tema"];

// Perfis do "Mapa de Funções por Perfil" quando o app é de agendamento.
export const PERFIS_AGENDAMENTO = ["Cliente", "Barbeiro", "Recepção/Caixa", "Dono"];

export const PUBLICOS_SUGERIDOS_POR_TIPO = {
  vendas: ["Comprador final", "Lojista", "Revendedor", "Afiliado", "Operador de logística"],
  estudo: ["Estudante / aluno", "Concurseiro / exame", "Professor / monitor", "Gestor de turma"],
  saas: ["Autônomo", "Equipe pequena", "Gestor / admin", "Financeiro / suporte"]
};
