import pb from '@/lib/pocketbase/client'
import { Funcionario } from './funcionarios'

export interface ItemComissaoFuncionario {
  funcionario_id: string
  nome: string
  porcentagem: number
  comissao_diaria: number
  valor_comissao: number
}

export interface RelatorioComissao {
  id: string
  mes: number
  ano: number
  faturamento_total: number
  dias_no_mes: number
  media_diaria: number
  total_dias_evento: number
  dias_evento: number[]
  itens_funcionarios: ItemComissaoFuncionario[]
  total_comissoes: number
  gerado_em: string
  created?: string
  updated?: string
}

export interface GerarRelatorioParams {
  mes: number
  ano: number
  faturamento_total: number
  dias_evento: number[]
  funcionarios: Funcionario[]
}

/**
 * Retorna o número de dias de um mês/ano
 */
export function getDiasNoMes(mes: number, ano: number): number {
  return new Date(ano, mes, 0).getDate()
}

/**
 * Regra de negócio do cálculo de comissão:
 * - Média diária = faturamento total do mês ÷ dias do mês
 * - Comissão do funcionário por dia de evento = média diária × (porcentagem ÷ 100)
 * - Total do funcionário = média diária × (porcentagem ÷ 100) × número de dias de evento marcados
 */
export function calcularComissoes(params: GerarRelatorioParams): {
  dias_no_mes: number
  media_diaria: number
  total_dias_evento: number
  itens_funcionarios: ItemComissaoFuncionario[]
  total_comissoes: number
} {
  const dias_no_mes = getDiasNoMes(params.mes, params.ano)
  const media_diaria = dias_no_mes > 0 ? params.faturamento_total / dias_no_mes : 0
  const total_dias_evento = params.dias_evento.length

  let total_comissoes = 0
  const itens_funcionarios: ItemComissaoFuncionario[] = params.funcionarios
    .filter((f) => f.ativo !== false)
    .map((func) => {
      const comissao_diaria = media_diaria * (func.porcentagem_comissao / 100)
      const valor_comissao = comissao_diaria * total_dias_evento
      total_comissoes += valor_comissao

      return {
        funcionario_id: func.id,
        nome: func.nome,
        porcentagem: func.porcentagem_comissao,
        comissao_diaria: Number(comissao_diaria.toFixed(2)),
        valor_comissao: Number(valor_comissao.toFixed(2)),
      }
    })

  return {
    dias_no_mes,
    media_diaria: Number(media_diaria.toFixed(2)),
    total_dias_evento,
    itens_funcionarios,
    total_comissoes: Number(total_comissoes.toFixed(2)),
  }
}

export async function salvarRelatorioComissao(
  params: GerarRelatorioParams,
): Promise<RelatorioComissao> {
  const calculo = calcularComissoes(params)
  const gerado_em = new Date().toISOString()

  const payload = {
    mes: params.mes,
    ano: params.ano,
    faturamento_total: params.faturamento_total,
    dias_no_mes: calculo.dias_no_mes,
    media_diaria: calculo.media_diaria,
    total_dias_evento: calculo.total_dias_evento,
    dias_evento: params.dias_evento,
    itens_funcionarios: calculo.itens_funcionarios,
    total_comissoes: calculo.total_comissoes,
    gerado_em,
  }

  const existing = await pb
    .collection('relatorios_comissao')
    .getFirstListItem(`mes = ${params.mes} && ano = ${params.ano}`)
    .catch(() => null)

  let record
  if (existing) {
    record = await pb.collection('relatorios_comissao').update(existing.id, payload)
  } else {
    record = await pb.collection('relatorios_comissao').create(payload)
  }

  return {
    id: record.id,
    mes: Number(record.mes),
    ano: Number(record.ano),
    faturamento_total: Number(record.faturamento_total),
    dias_no_mes: Number(record.dias_no_mes),
    media_diaria: Number(record.media_diaria),
    total_dias_evento: Number(record.total_dias_evento),
    dias_evento: Array.isArray(record.dias_evento) ? record.dias_evento : params.dias_evento,
    itens_funcionarios: Array.isArray(record.itens_funcionarios)
      ? record.itens_funcionarios
      : calculo.itens_funcionarios,
    total_comissoes: Number(record.total_comissoes),
    gerado_em: record.gerado_em,
    created: record.created,
    updated: record.updated,
  }
}

export async function obterRelatorioComissao(
  mes: number,
  ano: number,
): Promise<RelatorioComissao | null> {
  try {
    const record = await pb
      .collection('relatorios_comissao')
      .getFirstListItem(`mes = ${mes} && ano = ${ano}`)
      .catch(() => null)
    if (!record) return null

    let itens: ItemComissaoFuncionario[] = []
    if (Array.isArray(record.itens_funcionarios)) {
      itens = record.itens_funcionarios
    } else if (typeof record.itens_funcionarios === 'string') {
      try {
        itens = JSON.parse(record.itens_funcionarios)
      } catch {
        /* ignored */
      }
    }

    let dias: number[] = []
    if (Array.isArray(record.dias_evento)) {
      dias = record.dias_evento
    } else if (typeof record.dias_evento === 'string') {
      try {
        dias = JSON.parse(record.dias_evento)
      } catch {
        /* ignored */
      }
    }

    return {
      id: record.id,
      mes: Number(record.mes),
      ano: Number(record.ano),
      faturamento_total: Number(record.faturamento_total),
      dias_no_mes: Number(record.dias_no_mes),
      media_diaria: Number(record.media_diaria),
      total_dias_evento: Number(record.total_dias_evento),
      dias_evento: dias,
      itens_funcionarios: itens,
      total_comissoes: Number(record.total_comissoes),
      gerado_em: record.gerado_em,
      created: record.created,
      updated: record.updated,
    }
  } catch (err) {
    console.error('Erro ao obter relatório de comissão:', err)
    return null
  }
}
