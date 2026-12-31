/**
 * Serviço: grupos de produtos da TabletCloud (para comissão por grupo).
 *
 * A API da TabletCloud só é consultada SOB DEMANDA — esta função é chamada
 * exclusivamente quando o usuário abre o formulário de funcionário e clica em
 * "Carregar grupos" (ou o formulário carrega ao abrir, nunca em cron/período).
 */

import pb from '@/lib/pocketbase/client'

export interface GrupoTabletCloud {
  codigo: string
  nome: string
}

export interface CarregarGruposResponse {
  ok: boolean
  grupos?: GrupoTabletCloud[]
  total?: number
  error?: string
}

export async function listarGruposTabletCloud(): Promise<GrupoTabletCloud[]> {
  const backendUrl = import.meta.env.VITE_POCKETBASE_URL || ''
  const endpoint = `${backendUrl}/backend/v1/tabletcloud/grupos`

  const response = await fetch(endpoint, {
    method: 'GET',
    headers: { Authorization: pb.authStore.token },
  })
  const json = await response.json().catch(() => ({}))

  if (!response.ok || !json.ok) {
    throw new Error(json.error || `Erro HTTP ${response.status} ao carregar grupos da TabletCloud.`)
  }

  const grupos = Array.isArray(json.grupos) ? json.grupos : []
  return grupos
    .filter((g) => g && g.nome)
    .map((g) => ({ codigo: String(g.codigo || ''), nome: String(g.nome) }))
}
