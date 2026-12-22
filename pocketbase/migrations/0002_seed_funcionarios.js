migrate(
  (app) => {
    const funcionarios = app.findCollectionByNameOrId('funcionarios')

    const dadosIniciais = [
      { nome: 'Carlos Silva', porcentagem_comissao: 2.5, ativo: true },
      { nome: 'Mariana Souza', porcentagem_comissao: 3.0, ativo: true },
      { nome: 'Lucas Mendes', porcentagem_comissao: 1.5, ativo: true },
      { nome: 'Juliana Ferreira', porcentagem_comissao: 2.0, ativo: true },
    ]

    for (const item of dadosIniciais) {
      try {
        const existe = app.findFirstRecordByData('funcionarios', 'nome', item.nome)
        if (existe) continue
      } catch (_) {}

      const rec = new Record(funcionarios)
      rec.set('nome', item.nome)
      rec.set('porcentagem_comissao', item.porcentagem_comissao)
      rec.set('ativo', item.ativo)
      app.save(rec)
    }
  },
  (app) => {
    // rollback opcional
  },
)
