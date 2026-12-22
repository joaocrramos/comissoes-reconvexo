// Coleção relatorios_produtos_usuario: guarda o resultado agregado
// do relatório "Produtos Vendidos por Usuário" (montado a partir de
// cupom/get da API TabletCloud), um registro por mês/ano.
migrate(
  (app) => {
    const colecao = new Collection({
      name: 'relatorios_produtos_usuario',
      type: 'base',
      listRule: '',
      viewRule: '',
      createRule: '',
      updateRule: '',
      deleteRule: '',
      fields: [
        { name: 'mes', type: 'number', required: true, min: 1, max: 12, onlyInt: true },
        { name: 'ano', type: 'number', required: true, min: 2000, max: 2100, onlyInt: true },
        // [{ usuario_id, nome_usuario, cupons, total, itens: [{codigo, nome, grupo, num_vendas, quantidade, valor_total}] }]
        { name: 'usuarios', type: 'json' },
        { name: 'total_geral', type: 'number', required: false, min: 0 },
        { name: 'total_cupons', type: 'number', required: false, min: 0, onlyInt: true },
        { name: 'total_filiais', type: 'number', required: false, min: 0, onlyInt: true },
        { name: 'baixado_em', type: 'text' },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: [
        'CREATE UNIQUE INDEX idx_relatorios_produtos_usuario_mes_ano ON relatorios_produtos_usuario (mes, ano)',
      ],
    })
    app.save(colecao)
  },
  (app) => {
    const colecao = app.findCollectionByNameOrId('relatorios_produtos_usuario')
    if (colecao) app.delete(colecao)
  },
)
