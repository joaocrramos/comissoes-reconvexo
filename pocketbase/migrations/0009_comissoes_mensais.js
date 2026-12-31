/**
 * Migração 0009: configuração de comissões por mês.
 *
 * Nova coleção `comissoes_mensais`: uma linha por mês/ano guarda a
 * configuração completa de comissões daquele mês:
 *   - `porcentagem_geral`     : map funcionarioId -> % geral do mês (JSON)
 *   - `comissoes_grupo`       : map funcionarioId -> [{ grupo, porcentagem }]
 *                                (JSON, % de comissão por grupo de produto do mês)
 *
 * Quando um funcionário não tem entrada nesses maps, o Relatório de Comissões
 * usa a porcentagem padrão do cadastro dele (coleção `funcionarios`).
 */
migrate(
  (app) => {
    // Cria apenas se ainda não existir (idempotente contra reexecução parcial)
    try {
      app.findCollectionByNameOrId('comissoes_mensais')
      return
    } catch (_) {
      // não existe: segue para a criação
    }

    const collection = new Collection({
      name: 'comissoes_mensais',
      type: 'base',
      listRule: '@request.auth.id != null',
      viewRule: '@request.auth.id != null',
      createRule: '@request.auth.id != null',
      updateRule: '@request.auth.id != null',
      deleteRule: '@request.auth.id != null',
      fields: [
        { name: 'mes', type: 'number', required: true, onlyInt: true, min: 1, max: 12 },
        { name: 'ano', type: 'number', required: true, onlyInt: true, min: 2000, max: 2999 },
        // { "<funcionarioId>": 2.5, ... } — % geral do mês por funcionário
        { name: 'porcentagem_geral', type: 'json', maxSize: 200000 },
        // { "<funcionarioId>": [{ "grupo": "Nome", "porcentagem": 3 }, ...], ... }
        { name: 'comissoes_grupo', type: 'json', maxSize: 200000 },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: [
        'CREATE UNIQUE INDEX idx_comissoes_mensais_mes_ano ON comissoes_mensais (mes, ano)',
      ],
    })
    app.save(collection)
  },
  (app) => {
    try {
      const collection = app.findCollectionByNameOrId('comissoes_mensais')
      app.delete(collection)
    } catch (_) {
      // já não existe: nada a fazer
    }
  },
)
