import pb from '@/lib/pocketbase/client'
import { ComissaoGrupo } from './funcionarios'

/**
 * Serviço: configuração mensal de comissões (coleção `comissoes_mensais`).
 *
 * Um registro por mês/ano guarda os percentuais de comissão daquele mês:
 *   - `porcentagem_geral`: map funcionarioId -> % geral do mês
 *   - `comissoes_grupo`  : map funcionarioId -> ComissaoGrupo[] (por grupo)
 *
 * Funcionário sem entrada no map do mês usa o percentual padrão do cadastro
 * (coleção `funcionarios`) — ver `aplicarComissoesDoMes` em relatorios.ts.
 */

export interface ConfiguracaoComissoesMes {
  id: string
  mes: number
  ano: number
  porcentagem_geral: Record<string, number>
  comissoes_grupo: Record<string, ComissaoGrupo[]>
  created?: string
  updated?: string
}

function parseMap(raw: unknown): Record<string, unknown> | null {
  let valor: unknown = raw
  if (typeof raw === 'string') {
    try {
      valor = JSON.parse(raw)
    } catch {
      return null
    }
  }
  if (!valor || typeof valor !== 'object' || Array.isArray(valor)) return null
  return valor as Record<string, unknown>
}

function parsePorcentagemGeral(raw: unknown): Record<string, number> {
  const map = parseMap(raw)
  if (!map) return {}
  const saida: Record<string, number> = {}
  for (const [id, valor] of Object.entries(map)) {
    const num = Number(valor)
    if (id && Number.isFinite(num) && num >= 0 && num <= 100) saida[id] = num
  }
  return saida
}

function parseComissoesGrupo(raw: unknown): Record<string, ComissaoGrupo[]> {
  const map = parseMap(raw)
  if (!map) return {}
  const saida: Record<string, ComissaoGrupo[]> = {}
  for (const [id, lista] of Object.entries(map)) {
    if (!id || !Array.isArray(lista)) continue
    const itens: ComissaoGrupo[] = []
    for (const item of lista) {
      const obj = item as Record<string, unknown>
      const grupo = typeof obj?.grupo === 'string' ? obj.grupo : ''
      const porcentagem = Number(obj?.porcentagem)
      if (!grupo || !Number.isFinite(porcentagem) || porcentagem < 0 || porcentagem > 100) continue
      itens.push({ grupo, porcentagem })
    }
    if (itens.length > 0) saida[id] = itens
  }
  return saida
}

/** Busca a configuração de comissões do mês; null quando o mês nunca foi salvo. */
export async function obterComissoesMes(
  mes: number,
  ano: number,
): Promise<ConfiguracaoComissoesMes | null> {
  try {
    const record = await pb
      .collection('comissoes_mensais')
      .getFirstListItem(`mes = ${mes} && ano = ${ano}`)
      .catch(() => null)
    if (!record) return null
    return {
      id: record.id,
      mes: Number(record.mes),
      ano: Number(record.ano),
      porcentagem_geral: parsePorcentagemGeral(record.porcentagem_geral),
      comissoes_grupo: parseComissoesGrupo(record.comissoes_grupo),
      created: record.created,
      updated: record.updated,
    }
  } catch (err) {
    console.error('Erro ao buscar comissões do mês:', err)
    return null
  }
}

/** Salva (cria ou atualiza) a configuração completa do mês. */
export async function salvarComissoesMes(
  mes: number,
  ano: number,
  porcentagem_geral: Record<string, number>,
  comissoes_grupo: Record<string, ComissaoGrupo[]>,
): Promise<ConfiguracaoComissoesMes> {
  const payload = {
    mes,
    ano,
    porcentagem_geral,
    comissoes_grupo,
  }

  const existing = await pb
    .collection('comissoes_mensais')
    .getFirstListItem(`mes = ${mes} && ano = ${ano}`)
    .catch(() => null)

  const record = existing
    ? await pb.collection('comissoes_mensais').update(existing.id, payload)
    : await pb.collection('comissoes_mensais').create(payload)

  return {
    id: record.id,
    mes: Number(record.mes),
    ano: Number(record.ano),
    porcentagem_geral: parsePorcentagemGeral(record.porcentagem_geral),
    comissoes_grupo: parseComissoesGrupo(record.comissoes_grupo),
    created: record.created,
    updated: record.updated,
  }
}
