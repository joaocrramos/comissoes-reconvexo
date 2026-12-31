/**
 * Hook: relatório "Produtos Vendidos por Usuário" da TabletCloud
 *
 * Monta o relatório (equivalente ao "PROD. VENDIDOS POR USUÁRIO" do PDV Legal)
 * a partir de endpoints existentes da API TabletCloud:
 *   1. GET filial/get                          -> filiais da empresa (parâmetro `filiais`)
 *   2. GET cupom/get/{offset}/{ini}/{fim}/{filiais} -> cupons do período (blocos de até 10
 *      dias, máx. 100 registros por resposta, paginação por offset)
 *
 * Agrega por usuário (usuariooperador_id dos itens; nomeVendedor do cupom como nome) e
 * por produto dentro do usuário: código, nome, grupo, nº de cupons distintos, quantidade
 * e valor total. Cupons cancelados ou estornados são excluídos. Resultado salvo em
 * relatorios_produtos_usuario.
 *
 * O GRUPO de cada produto é preenchido cruzando com a API TabletCloud:
 *   3. GET produtos/get   -> produtos (codigo/codigoVenda + codGrupo + nomeGrupo)
 *   4. GET grupoprodutos/get -> grupos (codigo + nome), fallback do nome do grupo
 * Produtos sem grupo encontrado ficam com "" (exibido como "—" na tela). Se a busca de
 * produtos/grupos falhar, o relatório é salvo mesmo assim e a resposta inclui
 * grupo_ok: false + aviso_grupo com o motivo.
 *
 * Reutiliza o mesmo fluxo de autenticação OAuth do tabletcloud.pb.js
 * (corpo -> coleção `configuracoes` -> variáveis de ambiente).
 *
 * Rota protegida: exige sessão válida no PocketBase ($apis.requireAuth()).
 *
 * Os agregados usam Map (get/set/has/size) em vez de objetos com chave dinâmica.
 */

routerAdd(
  'POST',
  '/backend/v1/tabletcloud/baixar-produtos-usuario',
  (e) => {
    try {
      const info = e.requestInfo()
      const data = info.body || {}
      const mes = parseInt(data.mes, 10)
      const ano = parseInt(data.ano, 10)

      if (!mes || mes < 1 || mes > 12 || !ano) {
        return e.json(400, { ok: false, error: 'Mês e ano de competência são obrigatórios.' })
      }

      // --- Credenciais (mesma prioridade do baixar-faturamento) ---
      let username = data.username || ''
      let password = data.password || ''
      let clientId = data.client_id || ''
      let clientSecret = data.client_secret || ''

      const pares = [
        [username, 'tabletcloud_username', 'TABLETCLOUD_USERNAME'],
        [password, 'tabletcloud_password', 'TABLETCLOUD_PASSWORD'],
        [clientId, 'tabletcloud_client_id', 'TABLETCLOUD_CLIENT_ID'],
        [clientSecret, 'tabletcloud_client_secret', 'TABLETCLOUD_TOKEN'],
      ]
      for (const [valor, chave, envKey] of pares) {
        if (valor) continue
        try {
          const rec = $app.findFirstRecordByData('configuracoes', 'chave', chave)
          if (rec && rec.getString('valor')) {
            if (chave === 'tabletcloud_username') username = rec.getString('valor')
            if (chave === 'tabletcloud_password') password = rec.getString('valor')
            if (chave === 'tabletcloud_client_id') clientId = rec.getString('valor')
            if (chave === 'tabletcloud_client_secret') clientSecret = rec.getString('valor')
            continue
          }
        } catch (_) {}
        try {
          const envVal = $os.getenv(envKey) || ''
          if (envVal) {
            if (chave === 'tabletcloud_username') username = envVal
            if (chave === 'tabletcloud_password') password = envVal
            if (chave === 'tabletcloud_client_id') clientId = envVal
            if (chave === 'tabletcloud_client_secret') clientSecret = envVal
          }
        } catch (_) {}
      }

      if (!username || !password) {
        return e.json(400, {
          ok: false,
          error:
            'Credenciais da TabletCloud não configuradas. Acesse a tela de Configurações para informar login, senha, client_id e token.',
        })
      }

      // --- 1. Token (idêntico ao fluxo do faturamento) ---
      const bodyParams = [
        'grant_type=password',
        'username=' + encodeURIComponent(username),
        'password=' + encodeURIComponent(password),
      ]
      if (clientId) bodyParams.push('client_id=' + encodeURIComponent(clientId))
      if (clientSecret) bodyParams.push('client_secret=' + encodeURIComponent(clientSecret))

      const tokenRes = $http.send({
        url: 'https://api.tabletcloud.com.br/token',
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: bodyParams.join('&'),
        timeout: 30,
      })

      if (tokenRes.statusCode !== 200) {
        let errMsg = 'Falha de autenticação na TabletCloud (código ' + tokenRes.statusCode + ')'
        try {
          const errJson = JSON.parse(tokenRes.raw)
          if (errJson && (errJson.error_description || errJson.error || errJson.message)) {
            errMsg = errJson.error_description || errJson.error || errJson.message
          }
        } catch (_) {}
        return e.json(tokenRes.statusCode || 400, { ok: false, error: errMsg })
      }

      let tokenData = {}
      try {
        tokenData = JSON.parse(tokenRes.raw)
      } catch (_) {
        return e.json(500, {
          ok: false,
          error: 'Resposta inválida do servidor de tokens da TabletCloud.',
        })
      }
      const accessToken = tokenData.access_token
      if (!accessToken) {
        return e.json(500, { ok: false, error: 'Token de acesso não retornado pela TabletCloud.' })
      }

      const authHeaders = {
        Authorization: 'Bearer ' + accessToken,
        Accept: 'application/json',
      }

      // --- 2. Filiais da empresa ---
      const filiaisRes = $http.send({
        url: 'https://api.tabletcloud.com.br/filial/get',
        method: 'GET',
        headers: authHeaders,
        timeout: 30,
      })

      if (filiaisRes.statusCode !== 200) {
        return e.json(filiaisRes.statusCode || 400, {
          ok: false,
          error:
            'Erro ao listar as filiais na TabletCloud (HTTP ' +
            filiaisRes.statusCode +
            '): ' +
            String(filiaisRes.raw || '').substring(0, 300),
        })
      }

      let filiais = []
      try {
        filiais = JSON.parse(filiaisRes.raw)
      } catch (_) {
        return e.json(500, {
          ok: false,
          error:
            'Resposta inválida ao listar filiais da TabletCloud: ' +
            String(filiaisRes.raw || '').substring(0, 300),
        })
      }
      if (!Array.isArray(filiais) || filiais.length === 0) {
        return e.json(400, {
          ok: false,
          error: 'Nenhuma filial foi retornada pela TabletCloud para esta empresa.',
        })
      }
      const codigosFiliais = filiais
        .map((f) => parseInt(f && f.codigo, 10))
        .filter((c) => !isNaN(c) && c > 0)
      if (codigosFiliais.length === 0) {
        return e.json(400, {
          ok: false,
          error: 'As filiais retornadas pela TabletCloud não possuem código válido.',
        })
      }

      // --- 3. Cupons do mês, em blocos de até 10 dias, com paginação por offset ---
      const pad = (n) => (n < 10 ? '0' + n : '' + n)
      const fmt = (ano_, mes_, dia_) => ano_ + '-' + pad(mes_) + '-' + pad(dia_)
      const diasNoMes = new Date(ano, mes, 0).getDate()
      const filiaisParam = codigosFiliais.join(',')

      // mapa de agregação: usuario_id -> { nome, cupons: Map, itens: Map }
      const usuarios = new Map()
      let totalCupons = 0

      const registrarCupom = (cupom) => {
        // Cupons cancelados/estornados ficam de fora do relatório
        if (!cupom || cupom.iscancelado === true || cupom.isestornado === true) return

        const itens = Array.isArray(cupom.itens) ? cupom.itens : []
        if (itens.length === 0) return

        totalCupons++

        for (const item of itens) {
          if (!item || item.iscancelado === true) continue
          const usuarioId =
            item.usuariooperador_id !== undefined && item.usuariooperador_id !== null
              ? String(item.usuariooperador_id)
              : ''
          if (!usuarioId) continue

          if (!usuarios.has(usuarioId)) {
            usuarios.set(usuarioId, {
              nome: cupom.nomeVendedor || '',
              cupons: new Map(),
              itens: new Map(),
            })
          }
          const usuario = usuarios.get(usuarioId)
          if (!usuario.nome && cupom.nomeVendedor) {
            usuario.nome = cupom.nomeVendedor
          }

          // nº de vendas = cupons distintos em que o usuário vendeu o produto
          const chaveCupom =
            (cupom.venda_id !== undefined && cupom.venda_id !== null
              ? String(cupom.venda_id)
              : '') +
            '|' +
            (cupom.codcupom !== undefined && cupom.codcupom !== null ? String(cupom.codcupom) : '')
          usuario.cupons.set(chaveCupom, true)

          const codigoProduto =
            item.codproduto !== undefined && item.codproduto !== null
              ? String(item.codproduto)
              : item.cod !== undefined && item.cod !== null
                ? String(item.cod)
                : ''
          const nomeProduto = item.nomeProduto || 'Produto ' + (codigoProduto || 'sem código')
          const chaveProduto = codigoProduto + '::' + nomeProduto

          if (!usuario.itens.has(chaveProduto)) {
            usuario.itens.set(chaveProduto, {
              codigo: codigoProduto,
              nome: nomeProduto,
              grupo: item.grupo || item.nomeGrupo || item.grupoProduto || '',
              quantidade: 0,
              valor_total: 0,
              cupons: new Map(),
            })
          }
          const agregado = usuario.itens.get(chaveProduto)
          agregado.quantidade += item.quantidade ? Number(item.quantidade) : 0
          agregado.valor_total += item.valortotal ? Number(item.valortotal) : 0
          agregado.cupons.set(chaveCupom, true)
        }
      }

      const buscarBloco = (dataInicial, dataFinal) => {
        const tamanhoPagina = 100
        let offset = 0
        let guard = 0
        while (guard < 2000) {
          guard++
          const url =
            'https://api.tabletcloud.com.br/cupom/get/' +
            offset +
            '/' +
            dataInicial +
            '/' +
            dataFinal +
            '/' +
            filiaisParam
          const res = $http.send({
            url: url,
            method: 'GET',
            headers: authHeaders,
            timeout: 60,
          })
          if (res.statusCode !== 200) {
            throw new Error(
              'Erro ao consultar cupons na TabletCloud (HTTP ' +
                res.statusCode +
                ') para o período ' +
                dataInicial +
                ' a ' +
                dataFinal +
                ': ' +
                String(res.raw || '').substring(0, 300),
            )
          }
          let cupons = []
          try {
            cupons = JSON.parse(res.raw)
          } catch (_) {
            throw new Error(
              'Resposta inválida ao consultar cupons (' + dataInicial + ' a ' + dataFinal + ').',
            )
          }
          if (!Array.isArray(cupons)) cupons = []

          for (const cupom of cupons) registrarCupom(cupom)

          if (cupons.length < tamanhoPagina) break
          offset += tamanhoPagina
        }
      }

      // varre o mês em blocos de até 10 dias
      let diaInicial = 1
      while (diaInicial <= diasNoMes) {
        const diaFinalBloco = Math.min(diaInicial + 9, diasNoMes)
        buscarBloco(fmt(ano, mes, diaInicial), fmt(ano, mes, diaFinalBloco))
        diaInicial = diaFinalBloco + 1
      }

      // --- 4. Cruza com produtos e grupos da TabletCloud para preencher o GRUPO ---
      // A API devolve os produtos com codigo, codigoVenda, codGrupo e nomeGrupo; os
      // grupos com codigo e nome. O item do cupom não traz grupo — o cruzamento é pelo
      // código do produto (aceitando codigoVenda/codRefExterna como chaves alternativas).
      // Falha aqui NÃO derruba o relatório: ele é salvo com grupo vazio e a resposta
      // traz grupo_ok=false com o motivo.
      let grupoOk = true
      let avisoGrupo = ''

      const montarMapaGrupos = (grupos) => {
        const mapa = new Map()
        for (const g of Array.isArray(grupos) ? grupos : []) {
          if (!g) continue
          if (g.codigo !== undefined && g.codigo !== null)
            mapa.set('c' + String(g.codigo), g.nome || '')
          if (g.codRefExterna !== undefined && g.codRefExterna !== null)
            mapa.set('e' + String(g.codRefExterna), g.nome || '')
        }
        return mapa
      }

      const nomeGrupoDoProduto = (prod, mapaGrupos) => {
        if (!prod) return ''
        if (prod.nomeGrupo) return String(prod.nomeGrupo)
        const chaves = [prod.codGrupo, prod.codGrupoExterno]
        for (const chave of chaves) {
          if (chave === undefined || chave === null) continue
          const nome = mapaGrupos.get('c' + String(chave))
          if (nome) return nome
          const nomeExt = mapaGrupos.get('e' + String(chave))
          if (nomeExt) return nomeExt
        }
        return ''
      }

      try {
        const produtosRes = $http.send({
          url: 'https://api.tabletcloud.com.br/produtos/get',
          method: 'GET',
          headers: authHeaders,
          timeout: 60,
        })
        if (produtosRes.statusCode !== 200) {
          throw new Error(
            'produtos/get devolveu HTTP ' +
              produtosRes.statusCode +
              ': ' +
              String(produtosRes.raw || '').substring(0, 200),
          )
        }
        let produtos = []
        try {
          produtos = JSON.parse(produtosRes.raw)
        } catch (_) {
          throw new Error('Resposta inválida ao listar produtos da TabletCloud.')
        }
        if (!Array.isArray(produtos)) produtos = []

        let grupos = []
        try {
          const gruposRes = $http.send({
            url: 'https://api.tabletcloud.com.br/grupoprodutos/get',
            method: 'GET',
            headers: authHeaders,
            timeout: 60,
          })
          if (gruposRes.statusCode === 200) {
            const parsed = JSON.parse(gruposRes.raw)
            if (Array.isArray(parsed)) grupos = parsed
          }
        } catch (_) {}

        const mapaGrupos = montarMapaGrupos(grupos)

        // produto -> nome do grupo (indexado por todas as chaves possíveis)
        const grupoPorCodigo = new Map()
        for (const prod of produtos) {
          if (!prod) continue
          const nomeGrupo = nomeGrupoDoProduto(prod, mapaGrupos)
          if (!nomeGrupo) continue
          const chaves = [prod.codigo, prod.codigoVenda, prod.codRefExterna]
          for (const chave of chaves) {
            if (chave === undefined || chave === null) continue
            grupoPorCodigo.set(String(chave), nomeGrupo)
          }
        }

        for (const usuario of usuarios.values()) {
          for (const p of usuario.itens.values()) {
            if (p.grupo) continue
            if (p.codigo && grupoPorCodigo.has(p.codigo)) p.grupo = grupoPorCodigo.get(p.codigo)
          }
        }
      } catch (errGrupo) {
        grupoOk = false
        avisoGrupo =
          'Não foi possível preencher o grupo dos produtos: ' +
          (errGrupo && errGrupo.message ? errGrupo.message : String(errGrupo))
        console.log('[TC-PRODUTOS-USUARIO] aviso grupo: ' + avisoGrupo)
      }

      // --- 5. Monta o resultado final ---
      const usuariosResultado = []
      let totalGeral = 0
      for (const [usuarioId, u] of usuarios) {
        const itens = []
        let totalUsuario = 0
        for (const p of u.itens.values()) {
          const numVendas = p.cupons.size
          totalUsuario += p.valor_total
          itens.push({
            codigo: p.codigo,
            nome: p.nome,
            grupo: p.grupo,
            num_vendas: numVendas,
            quantidade: Number(p.quantidade.toFixed(3)),
            valor_total: Number(p.valor_total.toFixed(2)),
          })
        }
        itens.sort((a, b) => b.valor_total - a.valor_total)
        totalGeral += totalUsuario
        usuariosResultado.push({
          usuario_id: usuarioId,
          nome_usuario: u.nome || 'Usuário ' + usuarioId,
          cupons: u.cupons.size,
          total: Number(totalUsuario.toFixed(2)),
          itens: itens,
        })
      }
      usuariosResultado.sort((a, b) => b.total - a.total)

      const baixadoEm = new Date().toISOString()

      // --- 6. Salva/atualiza na coleção relatorios_produtos_usuario ---
      let registro = null
      try {
        registro = $app.findFirstRecordByFilter(
          'relatorios_produtos_usuario',
          'mes = ' + mes + ' && ano = ' + ano,
        )
      } catch (_) {}

      if (!registro) {
        const col = $app.findCollectionByNameOrId('relatorios_produtos_usuario')
        registro = new Record(col)
        registro.set('mes', mes)
        registro.set('ano', ano)
      }

      registro.set('usuarios', JSON.stringify(usuariosResultado))
      registro.set('total_geral', Number(totalGeral.toFixed(2)))
      registro.set('total_cupons', totalCupons)
      registro.set('total_filiais', codigosFiliais.length)
      registro.set('baixado_em', baixadoEm)
      $app.save(registro)

      console.log(
        '[TC-PRODUTOS-USUARIO] ' +
          mes +
          '/' +
          ano +
          ': ' +
          usuariosResultado.length +
          ' usuário(s), ' +
          totalCupons +
          ' cupom(ns), total R$ ' +
          totalGeral.toFixed(2),
      )

      return e.json(200, {
        ok: true,
        mes: mes,
        ano: ano,
        total_geral: Number(totalGeral.toFixed(2)),
        total_cupons: totalCupons,
        total_filiais: codigosFiliais.length,
        usuarios: usuariosResultado,
        grupo_ok: grupoOk,
        aviso_grupo: avisoGrupo,
        baixado_em: baixadoEm,
        registro_id: registro.id,
      })
    } catch (err) {
      return e.json(500, {
        ok: false,
        error:
          'Erro interno ao baixar produtos vendidos por usuário: ' + (err.message || String(err)),
      })
    }
  },
  $apis.requireAuth(),
)
