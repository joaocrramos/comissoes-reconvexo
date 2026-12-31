/**
 * Hook: rota para listar os GRUPOS DE PRODUTOS da TabletCloud
 *
 * GET /backend/v1/tabletcloud/grupos
 *
 * Chamada APENAS sob demanda pela tela de Funcionários (para o cadastro de
 * comissão por grupo de produto). Nunca é executada por cron ou automaticamente:
 * a rota só roda quando o navegador a aciona, e as credenciais usadas são as
 * mesmas do fluxo já existente (corpo -> coleção `configuracoes` -> ambiente).
 *
 * Resposta de sucesso:
 *   { ok, grupos: [{ codigo, nome }], total }
 */

routerAdd(
  'GET',
  '/backend/v1/tabletcloud/grupos',
  (e) => {
    try {
      // --- Credenciais (mesma prioridade dos demais endpoints) ---
      let username = ''
      let password = ''
      let clientId = ''
      let clientSecret = ''

      const pares = [
        ['tabletcloud_username', 'TABLETCLOUD_USERNAME'],
        ['tabletcloud_password', 'TABLETCLOUD_PASSWORD'],
        ['tabletcloud_client_id', 'TABLETCLOUD_CLIENT_ID'],
        ['tabletcloud_client_secret', 'TABLETCLOUD_TOKEN'],
      ]
      for (const [chave, envKey] of pares) {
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

      // --- 1. Token (mesmo fluxo de autenticação das demais rotas) ---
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

      // --- 2. GET grupoprodutos/get (mesmos campos usados no relatório de produtos) ---
      const gruposRes = $http.send({
        url: 'https://api.tabletcloud.com.br/grupoprodutos/get',
        method: 'GET',
        headers: {
          Authorization: 'Bearer ' + accessToken,
          Accept: 'application/json',
        },
        timeout: 60,
      })

      if (gruposRes.statusCode !== 200) {
        return e.json(gruposRes.statusCode || 400, {
          ok: false,
          error:
            'Erro ao listar grupos de produtos na TabletCloud (HTTP ' +
            gruposRes.statusCode +
            '): ' +
            String(gruposRes.raw || '').substring(0, 300),
        })
      }

      let gruposRaw = []
      try {
        gruposRaw = JSON.parse(gruposRes.raw)
      } catch (_) {
        return e.json(500, {
          ok: false,
          error:
            'Resposta inválida ao listar grupos de produtos da TabletCloud: ' +
            String(gruposRes.raw || '').substring(0, 300),
        })
      }
      if (!Array.isArray(gruposRaw)) gruposRaw = []

      // --- 3. Normaliza: código (interno e externo) + nome, sem duplicatas ---
      const vistos = {}
      const grupos = []
      for (const g of gruposRaw) {
        if (!g) continue
        const codigo = g.codigo !== undefined && g.codigo !== null ? String(g.codigo) : ''
        const codExterno =
          g.codRefExterna !== undefined && g.codRefExterna !== null ? String(g.codRefExterna) : ''
        const nome = g.nome || g.nomeGrupo || g.descricao || ''
        if (!nome) continue
        const chave = 'c' + codigo + '|e' + codExterno
        if (vistos[chave]) continue
        vistos[chave] = true
        grupos.push({ codigo: codigo, nome: String(nome) })
      }

      // Ordena alfabeticamente, sem acentos
      grupos.sort((a, b) =>
        String(a.nome).localeCompare(String(b.nome), 'pt-BR', { sensitivity: 'base' }),
      )

      return e.json(200, { ok: true, grupos: grupos, total: grupos.length })
    } catch (err) {
      return e.json(500, {
        ok: false,
        error: 'Erro interno ao listar grupos da TabletCloud: ' + (err.message || String(err)),
      })
    }
  },
  $apis.requireAuth(),
)
