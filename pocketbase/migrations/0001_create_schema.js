migrate(
  (app) => {
    // 1. configuracoes
    const configuracoes = new Collection({
      name: 'configuracoes',
      type: 'base',
      listRule: '',
      viewRule: '',
      createRule: '',
      updateRule: '',
      deleteRule: '',
      fields: [
        { name: 'chave', type: 'text', required: true },
        { name: 'valor', type: 'text' },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: ['CREATE UNIQUE INDEX idx_configuracoes_chave ON configuracoes (chave)'],
    })
    app.save(configuracoes)

    // 2. funcionarios
    const funcionarios = new Collection({
      name: 'funcionarios',
      type: 'base',
      listRule: '',
      viewRule: '',
      createRule: '',
      updateRule: '',
      deleteRule: '',
      fields: [
        { name: 'nome', type: 'text', required: true },
        { name: 'porcentagem_comissao', type: 'number', required: false, min: 0, max: 100 },
        { name: 'ativo', type: 'bool' },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
    })
    app.save(funcionarios)

    // 3. eventos_mes
    const eventosMes = new Collection({
      name: 'eventos_mes',
      type: 'base',
      listRule: '',
      viewRule: '',
      createRule: '',
      updateRule: '',
      deleteRule: '',
      fields: [
        { name: 'mes', type: 'number', required: true, min: 1, max: 12, onlyInt: true },
        { name: 'ano', type: 'number', required: true, min: 2000, max: 2100, onlyInt: true },
        { name: 'houve_eventos', type: 'bool' },
        { name: 'dias_evento', type: 'json' }, // array of days numbers e.g. [5, 12, 20]
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: ['CREATE UNIQUE INDEX idx_eventos_mes_ano ON eventos_mes (mes, ano)'],
    })
    app.save(eventosMes)

    // 4. faturamentos_mensais
    const faturamentos = new Collection({
      name: 'faturamentos_mensais',
      type: 'base',
      listRule: '',
      viewRule: '',
      createRule: '',
      updateRule: '',
      deleteRule: '',
      fields: [
        { name: 'mes', type: 'number', required: true, min: 1, max: 12, onlyInt: true },
        { name: 'ano', type: 'number', required: true, min: 2000, max: 2100, onlyInt: true },
        { name: 'valor_total', type: 'number', required: false, min: 0 },
        { name: 'detalhes', type: 'json' },
        { name: 'fonte', type: 'text' }, // "api" | "manual"
        { name: 'baixado_em', type: 'text' },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: ['CREATE UNIQUE INDEX idx_faturamentos_mes_ano ON faturamentos_mensais (mes, ano)'],
    })
    app.save(faturamentos)

    // 5. relatorios_comissao
    const relatorios = new Collection({
      name: 'relatorios_comissao',
      type: 'base',
      listRule: '',
      viewRule: '',
      createRule: '',
      updateRule: '',
      deleteRule: '',
      fields: [
        { name: 'mes', type: 'number', required: true, min: 1, max: 12, onlyInt: true },
        { name: 'ano', type: 'number', required: true, min: 2000, max: 2100, onlyInt: true },
        { name: 'faturamento_total', type: 'number', required: false, min: 0 },
        { name: 'dias_no_mes', type: 'number', required: true, min: 28, max: 31, onlyInt: true },
        { name: 'media_diaria', type: 'number', required: false, min: 0 },
        { name: 'total_dias_evento', type: 'number', required: false, min: 0, onlyInt: true },
        { name: 'dias_evento', type: 'json' },
        { name: 'itens_funcionarios', type: 'json' }, // array of { funcionario_id, nome, porcentagem, valor_comissao }
        { name: 'total_comissoes', type: 'number', required: false, min: 0 },
        { name: 'gerado_em', type: 'text' },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: ['CREATE INDEX idx_relatorios_mes_ano ON relatorios_comissao (mes, ano)'],
    })
    app.save(relatorios)
  },
  (app) => {
    const relatorios = app.findCollectionByNameOrId('relatorios_comissao')
    if (relatorios) app.delete(relatorios)
    const faturamentos = app.findCollectionByNameOrId('faturamentos_mensais')
    if (faturamentos) app.delete(faturamentos)
    const eventosMes = app.findCollectionByNameOrId('eventos_mes')
    if (eventosMes) app.delete(eventosMes)
    const funcionarios = app.findCollectionByNameOrId('funcionarios')
    if (funcionarios) app.delete(funcionarios)
    const configuracoes = app.findCollectionByNameOrId('configuracoes')
    if (configuracoes) app.delete(configuracoes)
  },
)
