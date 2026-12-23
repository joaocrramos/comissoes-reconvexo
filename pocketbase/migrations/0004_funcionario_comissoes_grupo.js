/**
 * Migração 0004: campo de comissão por grupo de produto no funcionário.
 *
 * Cada funcionário passa a poder ter uma lista de comissões por grupo da
 * TabletCloud, persistida como JSON na própria coleção `funcionarios`:
 *   [{ "grupo": "nome do grupo", "porcentagem": 2.5 }, ...]
 * Funcionário sem grupos cadastrados permanece com o valor [] (só % geral).
 */
migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('funcionarios')
    if (!col.fields.getByName('comissoes_grupo')) {
      col.fields.add(new JSONField({ name: 'comissoes_grupo', maxSize: 200000 }))
      app.save(col)
    }
  },
  (app) => {
    const col = app.findCollectionByNameOrId('funcionarios')
    if (col.fields.getByName('comissoes_grupo')) {
      col.fields.removeByName('comissoes_grupo')
      app.save(col)
    }
  },
)
