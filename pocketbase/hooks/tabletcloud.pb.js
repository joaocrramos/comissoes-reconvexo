/**
 * Hook para proxy das chamadas à API da TabletCloud
 * Permite autenticar e baixar o relatório mensal contornando restrições de CORS no navegador
 *
 * Fluxo de autenticação real (https://api.tabletcloud.com.br/):
 *   1. POST /token (x-www-form-urlencoded) com username, password, grant_type=password,
 *      client_id (cod_empresa) e client_secret (senha de acesso) -> access_token (bearer, 6h)
 *   2. GET licenciamento/relatorioMensal/{mes}/{ano}/{detalhes} com "Authorization: Bearer <token>"
 *
 * Prioridade das credenciais: corpo da requisição -> coleção `configuracoes` -> variáveis de ambiente.
 * (Toda a lógica fica inline nos callbacks: o JSVM do PocketBase não compartilha o escopo de
 * topo com os callbacks.)
 */

// TEMPORÁRIO: teste de integração ao vivo (remover após validação)
cronAdd('tabletcloud-teste-integracao', '* * * * *', () => {
  try {
    let username = ''
    let password = ''
    let clientId = ''
    let clientSecret = ''
    const pares = [
      ['tabletcloud_username', 'TABLETCLOUD_USERNAME', (v) => (username = v)],
      ['tabletcloud_password', 'TABLETCLOUD_PASSWORD', (v) => (password = v)],
      ['tabletcloud_client_id', 'TABLETCLOUD_CLIENT_ID', (v) => (clientId = v)],
      ['tabletcloud_client_secret', 'TABLETCLOUD_TOKEN', (v) => (clientSecret = v)],
    ]
    for (const [chave, envKey, setter] of pares) {
      try {
        const rec = $app.findFirstRecordByData('configuracoes', 'chave', chave)
        if (rec && rec.getString('valor')) {
          setter(rec.getString('valor'))
          continue
        }
      } catch (_) {}
      try {
        const envVal = $os.getenv(envKey) || ''
        if (envVal) setter(envVal)
      } catch (_) {}
    }

    if (!username || !password) {
      console.log('[TC-TESTE] Sem credenciais configuradas.')
      return
    }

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

    console.log('[TC-TESTE] POST /token -> HTTP ' + tokenRes.statusCode)

    if (tokenRes.statusCode !== 200) {
      console.log('[TC-TESTE] Resposta do token: ' + tokenRes.raw)
      return
    }

    const tokenData = JSON.parse(tokenRes.raw)
    console.log(
      '[TC-TESTE] Token OK. expires_in=' +
        tokenData.expires_in +
        ' client_id=' +
        (clientId || 'ausente') +
        ' token_prefixo=' +
        String(tokenData.access_token || '').substring(0, 6),
    )

    const agora = new Date()
    const mes = agora.getMonth() + 1
    const ano = agora.getFullYear()

    const relRes = $http.send({
      url:
        'https://api.tabletcloud.com.br/licenciamento/relatorioMensal/' +
        mes +
        '/' +
        ano +
        '/false',
      method: 'GET',
      headers: {
        Authorization: 'Bearer ' + tokenData.access_token,
        Accept: 'application/json',
      },
      timeout: 45,
    })

    console.log(
      '[TC-TESTE] GET relatorioMensal/' + mes + '/' + ano + ' -> HTTP ' + relRes.statusCode,
    )
    if (relRes.statusCode !== 200) {
      console.log('[TC-TESTE] Erro relatorio: ' + relRes.raw)
      return
    }

    const relData = JSON.parse(relRes.raw)
    console.log(
      '[TC-TESTE] ValorTotalGeral=' +
        (relData.valorTotalGeral !== undefined ? relData.valorTotalGeral : relData.ValorTotalGeral),
    )
    console.log('[TC-TESTE] Chaves da resposta: ' + Object.keys(relData).join(', '))
    console.log('[TC-TESTE] Amostra da resposta: ' + relRes.raw.substring(0, 800))
  } catch (err) {
    console.log('[TC-TESTE] ERRO: ' + (err.message || String(err)))
  }
})

routerAdd('POST', '/backend/v1/tabletcloud/testar-conexao', (e) => {
  try {
    const info = e.requestInfo()
    const data = info.body || {}

    let username = data.username || ''
    let password = data.password || ''
    let clientId = data.client_id || ''
    let clientSecret = data.client_secret || ''

    // Fallback: coleção configuracoes, depois variáveis de ambiente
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
        error: 'Usuário e senha OEM são obrigatórios (ou precisam estar salvos nas Configurações).',
      })
    }

    // 1. Obter Token: POST /token (x-www-form-urlencoded)
    const bodyParams = [
      'grant_type=password',
      'username=' + encodeURIComponent(username),
      'password=' + encodeURIComponent(password),
    ]
    if (clientId) {
      bodyParams.push('client_id=' + encodeURIComponent(clientId))
    }
    if (clientSecret) {
      bodyParams.push('client_secret=' + encodeURIComponent(clientSecret))
    }

    const tokenRes = $http.send({
      url: 'https://api.tabletcloud.com.br/token',
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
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

    const tokenData = JSON.parse(tokenRes.raw)
    return e.json(200, {
      ok: true,
      message: 'Conexão estabelecida com sucesso! Token de acesso gerado pela TabletCloud.',
      expires_in: tokenData.expires_in,
      client_id_usado: clientId || null,
    })
  } catch (err) {
    return e.json(500, {
      ok: false,
      error: 'Erro ao conectar à TabletCloud: ' + (err.message || String(err)),
    })
  }
})

routerAdd('POST', '/backend/v1/tabletcloud/baixar-faturamento', (e) => {
  try {
    const info = e.requestInfo()
    const data = info.body || {}
    const mes = parseInt(data.mes, 10)
    const ano = parseInt(data.ano, 10)

    let username = data.username || ''
    let password = data.password || ''
    let clientId = data.client_id || ''
    let clientSecret = data.client_secret || ''

    if (!mes || !ano) {
      return e.json(400, { ok: false, error: 'Mês e ano de competência são obrigatórios.' })
    }

    // Fallback: coleção configuracoes, depois variáveis de ambiente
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

    // 1. Obter Token: POST /token (x-www-form-urlencoded)
    const bodyParams = [
      'grant_type=password',
      'username=' + encodeURIComponent(username),
      'password=' + encodeURIComponent(password),
    ]
    if (clientId) {
      bodyParams.push('client_id=' + encodeURIComponent(clientId))
    }
    if (clientSecret) {
      bodyParams.push('client_secret=' + encodeURIComponent(clientSecret))
    }

    const tokenRes = $http.send({
      url: 'https://api.tabletcloud.com.br/token',
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: bodyParams.join('&'),
      timeout: 30,
    })

    if (tokenRes.statusCode !== 200) {
      let errMsg = 'Credenciais inválidas na TabletCloud (código ' + tokenRes.statusCode + ')'
      try {
        const errJson = JSON.parse(tokenRes.raw)
        if (errJson && (errJson.error_description || errJson.error || errJson.message)) {
          errMsg = errJson.error_description || errJson.error || errJson.message
        }
      } catch (_) {}
      return e.json(tokenRes.statusCode || 400, { ok: false, error: errMsg })
    }

    const tokenData = JSON.parse(tokenRes.raw)
    const accessToken = tokenData.access_token
    if (!accessToken) {
      return e.json(500, { ok: false, error: 'Token de acesso não retornado pela TabletCloud.' })
    }

    // 2. Chamar endpoint de relatório mensal
    // GET licenciamento/relatorioMensal/{mesCompetencia}/{anoCompetencia}/{comDetalhesDeCadaFilial}
    const relatorioUrl =
      'https://api.tabletcloud.com.br/licenciamento/relatorioMensal/' + mes + '/' + ano + '/false'

    const relatorioRes = $http.send({
      url: relatorioUrl,
      method: 'GET',
      headers: {
        Authorization: 'Bearer ' + accessToken,
        Accept: 'application/json',
      },
      timeout: 45,
    })

    if (relatorioRes.statusCode !== 200) {
      return e.json(relatorioRes.statusCode || 400, {
        ok: false,
        error:
          'Erro ao consultar faturamento na TabletCloud (HTTP ' +
          relatorioRes.statusCode +
          '): ' +
          relatorioRes.raw,
      })
    }

    let relatorioData = {}
    try {
      relatorioData = JSON.parse(relatorioRes.raw)
    } catch (err) {
      return e.json(500, {
        ok: false,
        error: 'Resposta da TabletCloud não é um JSON válido: ' + relatorioRes.raw,
      })
    }

    // Extrai o valor total geral (a API devolve "ValorTotalGeral" — minúsculas no JSON .NET)
    const valorTotal =
      typeof relatorioData.valorTotalGeral === 'number'
        ? relatorioData.valorTotalGeral
        : typeof relatorioData.ValorTotalGeral === 'number'
          ? relatorioData.ValorTotalGeral
          : 0

    // Salva ou atualiza na coleção faturamentos_mensais
    let faturamentoRecord = null
    try {
      faturamentoRecord = $app.findFirstRecordByFilter(
        'faturamentos_mensais',
        'mes = ' + mes + ' && ano = ' + ano,
      )
    } catch (_) {}

    if (!faturamentoRecord) {
      const col = $app.findCollectionByNameOrId('faturamentos_mensais')
      faturamentoRecord = new Record(col)
      faturamentoRecord.set('mes', mes)
      faturamentoRecord.set('ano', ano)
    }

    faturamentoRecord.set('valor_total', valorTotal)
    faturamentoRecord.set('detalhes', JSON.stringify(relatorioData))
    faturamentoRecord.set('fonte', 'api')
    faturamentoRecord.set('baixado_em', new Date().toISOString())
    $app.save(faturamentoRecord)

    return e.json(200, {
      ok: true,
      mes: mes,
      ano: ano,
      valor_total: valorTotal,
      detalhes: relatorioData,
      faturamento_id: faturamentoRecord.id,
      baixado_em: faturamentoRecord.getString('baixado_em'),
    })
  } catch (err) {
    return e.json(500, {
      ok: false,
      error: 'Erro interno no servidor ao baixar faturamento: ' + (err.message || String(err)),
    })
  }
})
