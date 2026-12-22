/**
 * Hook para proxy das chamadas à API da TabletCloud
 * Permite autenticar e baixar o relatório mensal contornando restrições de CORS no navegador
 */

routerAdd('POST', '/backend/v1/tabletcloud/testar-conexao', (e) => {
  try {
    const info = e.requestInfo()
    const data = info.body || {}
    const username = data.username || ''
    const password = data.password || ''
    const client_id = data.client_id || ''
    const client_secret = data.client_secret || ''

    if (!username || !password) {
      return e.json(400, { ok: false, error: 'Usuário e senha OEM são obrigatórios.' })
    }

    // Tenta obter token na API da TabletCloud
    const tokenUrl = 'https://api.tabletcloud.com.br/token'
    const bodyParams = [
      'grant_type=password',
      'username=' + encodeURIComponent(username),
      'password=' + encodeURIComponent(password),
    ]
    if (client_id) {
      bodyParams.push('client_id=' + encodeURIComponent(client_id))
    }
    if (client_secret) {
      bodyParams.push('client_secret=' + encodeURIComponent(client_secret))
    }

    const tokenRes = $http.send({
      url: tokenUrl,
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
      return e.json(tokenRes.statusCode || 400, { ok: false, error: errMsg, raw: tokenRes.raw })
    }

    const tokenData = JSON.parse(tokenRes.raw)
    return e.json(200, {
      ok: true,
      message: 'Conexão estabelecida com sucesso!',
      expires_in: tokenData.expires_in,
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
    let client_id = data.client_id || ''
    let client_secret = data.client_secret || ''

    if (!mes || !ano) {
      return e.json(400, { ok: false, error: 'Mês e ano de competência são obrigatórios.' })
    }

    // Se as credenciais não foram enviadas no corpo, tenta buscar da coleção configuracoes
    if (!username || !password) {
      try {
        const confUser = $app.findFirstRecordByData(
          'configuracoes',
          'chave',
          'tabletcloud_username',
        )
        if (confUser) username = confUser.getString('valor')
      } catch (_) {}
      try {
        const confPass = $app.findFirstRecordByData(
          'configuracoes',
          'chave',
          'tabletcloud_password',
        )
        if (confPass) password = confPass.getString('valor')
      } catch (_) {}
      try {
        const confCid = $app.findFirstRecordByData(
          'configuracoes',
          'chave',
          'tabletcloud_client_id',
        )
        if (confCid) client_id = confCid.getString('valor')
      } catch (_) {}
      try {
        const confSec = $app.findFirstRecordByData(
          'configuracoes',
          'chave',
          'tabletcloud_client_secret',
        )
        if (confSec) client_secret = confSec.getString('valor')
      } catch (_) {}
    }

    if (!username || !password) {
      return e.json(400, {
        ok: false,
        error:
          'Credenciais da TabletCloud não configuradas. Acesse a tela de Configurações para informar seu login e senha OEM.',
      })
    }

    // 1. Obter Token
    const tokenUrl = 'https://api.tabletcloud.com.br/token'
    const bodyParams = [
      'grant_type=password',
      'username=' + encodeURIComponent(username),
      'password=' + encodeURIComponent(password),
    ]
    if (client_id) {
      bodyParams.push('client_id=' + encodeURIComponent(client_id))
    }
    if (client_secret) {
      bodyParams.push('client_secret=' + encodeURIComponent(client_secret))
    }

    const tokenRes = $http.send({
      url: tokenUrl,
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

    // Extrai o valor total geral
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
