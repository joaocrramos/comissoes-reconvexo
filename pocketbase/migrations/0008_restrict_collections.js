/**
 * Migration 0008 — Fecha ao público as coleções de dados do painel.
 *
 * Antes, as coleções tinham regras vazias (""), ou seja, qualquer visitante
 * anônimo lia e alterava faturamentos, eventos, funcionários e relatórios.
 * Agora todas as operações exigem um usuário logado.
 *
 * O rollback é intencionalmente vazio: reabrir as coleções ao público não é
 * uma operação segura de desfazer. Para reverter, ajuste as regras manualmente.
 */

migrate(
  (app) => {
    const colecoes = [
      'configuracoes',
      'faturamentos_mensais',
      'eventos_mes',
      'funcionarios',
      'relatorios_comissao',
      'relatorios_produtos_usuario',
    ]
    for (const nome of colecoes) {
      const col = app.findCollectionByNameOrId(nome)
      col.listRule = '@request.auth.id != null'
      col.viewRule = '@request.auth.id != null'
      col.createRule = '@request.auth.id != null'
      col.updateRule = '@request.auth.id != null'
      col.deleteRule = '@request.auth.id != null'
      app.save(col)
    }
  },
  (app) => {
    // Sem rollback automático: não reabrir dados ao público.
  },
)
