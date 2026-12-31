import pb from '@/lib/pocketbase/client'

export interface ItemProdutoUsuario {
  codigo: string
  nome: string
  grupo: string
  num_vendas: number
  quantidade: number
  valor_total: number
}

export interface UsuarioProdutos {
  usuario_id: string
  nome_usuario: string
  cupons: number
  total: number
  itens: ItemProdutoUsuario[]
}

export interface RelatorioProdutosUsuario {
  id: string
  mes: number
  ano: number
  usuarios: UsuarioProdutos[]
  total_geral: number
  total_cupons: number
  total_filiais: number
  baixado_em: string
  created?: string
  updated?: string
}

export interface BaixarProdutosUsuarioResponse {
  ok: boolean
  mes?: number
  ano?: number
  total_geral?: number
  total_cupons?: number
  total_filiais?: number
  usuarios?: UsuarioProdutos[]
  /** false quando o cruzamento com produtos/grupos falhou e o grupo ficou vazio */
  grupo_ok?: boolean
  aviso_grupo?: string
  baixado_em?: string
  registro_id?: string
  error?: string
}

function parseUsuarios(valor: unknown): UsuarioProdutos[] {
  if (Array.isArray(valor)) return valor as UsuarioProdutos[]
  if (typeof valor === 'string') {
    try {
      const parsed = JSON.parse(valor)
      return Array.isArray(parsed) ? (parsed as UsuarioProdutos[]) : []
    } catch {
      return []
    }
  }
  return []
}

export async function obterRelatorioProdutosUsuario(
  mes: number,
  ano: number,
): Promise<RelatorioProdutosUsuario | null> {
  try {
    const record = await pb
      .collection('relatorios_produtos_usuario')
      .getFirstListItem(`mes = ${mes} && ano = ${ano}`)
      .catch(() => null)
    if (!record) return null

    return {
      id: record.id,
      mes: Number(record.mes),
      ano: Number(record.ano),
      usuarios: parseUsuarios(record.usuarios),
      total_geral: Number(record.total_geral) || 0,
      total_cupons: Number(record.total_cupons) || 0,
      total_filiais: Number(record.total_filiais) || 0,
      baixado_em: record.baixado_em || record.created || '',
      created: record.created,
      updated: record.updated,
    }
  } catch (err) {
    console.error('Erro ao buscar relatório de produtos por usuário:', err)
    return null
  }
}

export async function baixarProdutosUsuarioTabletCloud(params: {
  mes: number
  ano: number
}): Promise<BaixarProdutosUsuarioResponse> {
  const backendUrl = import.meta.env.VITE_POCKETBASE_URL || ''
  const endpoint = `${backendUrl}/backend/v1/tabletcloud/baixar-produtos-usuario`

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: pb.authStore.token,
    },
    body: JSON.stringify({
      mes: params.mes,
      ano: params.ano,
    }),
  })

  const json = await response.json().catch(() => ({}))

  if (!response.ok || !json.ok) {
    throw new Error(
      json.error ||
        `Erro HTTP ${response.status} ao baixar produtos vendidos por usuário da TabletCloud.`,
    )
  }

  return json as BaixarProdutosUsuarioResponse
}
