import pb from '@/lib/pocketbase/client'

export interface FaturamentoMensal {
  id: string
  mes: number
  ano: number
  valor_total: number
  detalhes?: Record<string, unknown>
  fonte: string
  baixado_em: string
  created?: string
  updated?: string
}

export interface BaixarFaturamentoParams {
  mes: number
  ano: number
  username?: string
  password?: string
  clientId?: string
  token?: string
}

export interface BaixarFaturamentoResponse {
  ok: boolean
  mes?: number
  ano?: number
  valor_total?: number
  detalhes?: Record<string, unknown>
  faturamento_id?: string
  baixado_em?: string
  error?: string
}

export async function obterFaturamentoMes(
  mes: number,
  ano: number,
): Promise<FaturamentoMensal | null> {
  try {
    const record = await pb
      .collection('faturamentos_mensais')
      .getFirstListItem(`mes = ${mes} && ano = ${ano}`)
      .catch(() => null)
    if (!record) return null

    let detalhes = {}
    if (typeof record.detalhes === 'object' && record.detalhes !== null) {
      detalhes = record.detalhes
    } else if (typeof record.detalhes === 'string') {
      try {
        detalhes = JSON.parse(record.detalhes)
      } catch {
        /* ignored */
      }
    }

    return {
      id: record.id,
      mes: Number(record.mes),
      ano: Number(record.ano),
      valor_total: Number(record.valor_total),
      detalhes,
      fonte: record.fonte || 'api',
      baixado_em: record.baixado_em || record.created,
      created: record.created,
      updated: record.updated,
    }
  } catch (err) {
    console.error('Erro ao buscar faturamento:', err)
    return null
  }
}

export async function baixarFaturamentoTabletCloud(
  params: BaixarFaturamentoParams,
): Promise<BaixarFaturamentoResponse> {
  const backendUrl = import.meta.env.VITE_POCKETBASE_URL || ''
  const endpoint = `${backendUrl}/backend/v1/tabletcloud/baixar-faturamento`

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: pb.authStore.token,
    },
    body: JSON.stringify({
      mes: params.mes,
      ano: params.ano,
      username: params.username,
      password: params.password,
      client_id: params.clientId,
      client_secret: params.token,
    }),
  })

  const json = await response.json().catch(() => ({}))

  if (!response.ok || !json.ok) {
    throw new Error(
      json.error || `Erro HTTP ${response.status} ao baixar faturamento da TabletCloud.`,
    )
  }

  return json as BaixarFaturamentoResponse
}

export async function testarConexaoTabletCloud(creds: {
  username: string
  password: string
  clientId?: string
  token?: string
}): Promise<{ ok: boolean; message?: string; error?: string }> {
  const backendUrl = import.meta.env.VITE_POCKETBASE_URL || ''
  const endpoint = `${backendUrl}/backend/v1/tabletcloud/testar-conexao`

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: pb.authStore.token,
    },
    body: JSON.stringify({
      username: creds.username,
      password: creds.password,
      client_id: creds.clientId,
      client_secret: creds.token,
    }),
  })

  const json = await response.json().catch(() => ({}))

  if (!response.ok || !json.ok) {
    return { ok: false, error: json.error || `Erro HTTP ${response.status} ao conectar.` }
  }

  return { ok: true, message: json.message || 'Conexão bem-succeedida!' }
}

export async function salvarFaturamentoManual(
  mes: number,
  ano: number,
  valor_total: number,
): Promise<FaturamentoMensal> {
  const existing = await pb
    .collection('faturamentos_mensais')
    .getFirstListItem(`mes = ${mes} && ano = ${ano}`)
    .catch(() => null)
  const payload = {
    mes,
    ano,
    valor_total,
    fonte: 'manual',
    baixado_em: new Date().toISOString(),
    detalhes: { informadoManualmente: true },
  }

  if (existing) {
    const rec = await pb.collection('faturamentos_mensais').update(existing.id, payload)
    return {
      id: rec.id,
      mes: Number(rec.mes),
      ano: Number(rec.ano),
      valor_total: Number(rec.valor_total),
      fonte: 'manual',
      baixado_em: rec.baixado_em,
      created: rec.created,
      updated: rec.updated,
    }
  } else {
    const rec = await pb.collection('faturamentos_mensais').create(payload)
    return {
      id: rec.id,
      mes: Number(rec.mes),
      ano: Number(rec.ano),
      valor_total: Number(rec.valor_total),
      fonte: 'manual',
      baixado_em: rec.baixado_em,
      created: rec.created,
      updated: rec.updated,
    }
  }
}
