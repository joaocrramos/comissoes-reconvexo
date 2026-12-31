import pb from '@/lib/pocketbase/client'
import { Funcionario, ComissaoGrupo } from './funcionarios'
import { ConfiguracaoComissoesMes } from './comissoesMensais'

export interface ComissaoGrupoRelatorio {
  grupo: string
  porcentagem: number
  /** Faturamento do grupo no mês (média diária × dias de evento) — null quando indisponível */
  faturamento_grupo: number | null
  comissao_grupo: number | null
  faturamento_disponivel: boolean
}

export interface ItemComissaoFuncionario {
  funcionario_id: string
  nome: string
  /** % aplicado: o do mês quando configurado, senão o padrão do cadastro */
  porcentagem: number
  /** true quando o % veio da configuração do mês (não do cadastro padrão) */
  porcentagem_do_mes: boolean
  comissao_diaria: number
  valor_comissao: number
  /** Comissões por grupo de produto (preenchido só para funcionários com % por grupo) */
  comissoes_grupo?: ComissaoGrupoRelatorio[]
  /** true quando o faturamento por grupo estava disponível nos dados baixados */
  faturamento_grupo_disponivel?: boolean
  /** Nota explicativa quando o faturamento por grupo não está disponível */
  aviso_grupo?: string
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
  /** Percentuais específicos do mês (opcional): prioridade sobre o cadastro */
  comissoes_mes?: {
    porcentagem_geral?: Record<string, number>
    comissoes_grupo?: Record<string, ComissaoGrupo[]>
  }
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
 * Extrai as comissões por grupo cadastradas no funcionário (campo JSON
 * `comissoes_grupo`), tolerante a JSON em string.
 */
function extrairComissoesGrupo(funcionario: Funcionario): ComissaoGrupo[] {
  const raw = (funcionario as unknown as Record<string, unknown>).comissoes_grupo
  if (Array.isArray(raw)) return raw as ComissaoGrupo[]
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed)) return parsed as ComissaoGrupo[]
    } catch {
      /* ignored */
    }
  }
  return []
}

/**
 * Soma o faturamento por grupo de produto do mês a partir dos dados JÁ
 * BAIXADOS no painel (relatório "Produtos Vendidos por Usuário", que cruza os
 * cupons com produtos/get e grupoprodutos/get). Não chama a API da
 * TabletCloud sob nenhuma hipótese: se o relatório não foi baixado, devolve
 * null e o relatório mostra apenas o % cadastrado.
 */
async function buscarFaturamentoPorGrupo(
  mes: number,
  ano: number,
): Promise<Record<string, number> | null> {
  try {
    const record = await pb
      .collection('relatorios_produtos_usuario')
      .getFirstListItem(`mes = ${mes} && ano = ${ano}`)
      .catch(() => null)
    if (!record) return null

    let usuarios: Array<Record<string, unknown>> = []
    if (Array.isArray(record.usuarios)) {
      usuarios = record.usuarios
    } else if (typeof record.usuarios === 'string') {
      try {
        const parsed = JSON.parse(record.usuarios)
        if (Array.isArray(parsed)) usuarios = parsed
      } catch {
        /* ignored */
      }
    }
    if (usuarios.length === 0) return null

    const porGrupo: Record<string, number> = {}
    for (const usuario of usuarios) {
      const itens = Array.isArray(usuario?.itens) ? usuario.itens : []
      for (const item of itens) {
        const it = item as Record<string, unknown>
        if (!it || typeof it.grupo !== 'string' || !it.grupo) continue
        porGrupo[it.grupo] = (porGrupo[it.grupo] || 0) + Number(it.valor_total || 0)
      }
    }
    return porGrupo
  } catch {
    return null
  }
}

/**
 * Regra de negócio do cálculo de comissão:
 * - Média diária = faturamento total do mês ÷ dias do mês
 * - Comissão do funcionário por dia de evento = média diária × (porcentagem ÷ 100)
 * - Total do funcionário = média diária × (porcentagem ÷ 100) × número de dias de evento marcados
 *
 * Para funcionários com comissão por grupo de produto, aplica a mesma regra de
 * média diária sobre o faturamento de CADA grupo (quando disponível nos dados
 * já baixados). Sem faturamento por grupo, apenas reporta o % cadastrado, sem
 * inventar valores.
 */
export function calcularComissoes(
  params: GerarRelatorioParams,
  faturamentoPorGrupo?: Record<string, number> | null,
  comissoesMes?: ConfiguracaoComissoesMes | null,
): {
  dias_no_mes: number
  media_diaria: number
  total_dias_evento: number
  itens_funcionarios: ItemComissaoFuncionario[]
  total_comissoes: number
} {
  const dias_no_mes = getDiasNoMes(params.mes, params.ano)
  const media_diaria = dias_no_mes > 0 ? params.faturamento_total / dias_no_mes : 0
  const total_dias_evento = params.dias_evento.length
  const configMes = params.comissoes_mes || {}
  const porcentagemGeralMes = configMes.porcentagem_geral || {}
  const comissoesGrupoMes = configMes.comissoes_grupo || {}

  let total_comissoes = 0
  const itens_funcionarios: ItemComissaoFuncionario[] = params.funcionarios
    .filter((f) => f.ativo !== false)
    .map((func) => {
      // Percentual do mês tem prioridade; sem configuração específica, usa o
      // percentual padrão do cadastro do funcionário.
      const pctMes = porcentagemGeralMes[func.id]
      const porcentagemAplicada = Number.isFinite(pctMes)
        ? (pctMes as number)
        : func.porcentagem_comissao
      const porcentagemDoMes = Number.isFinite(pctMes)

      const comissao_diaria = media_diaria * (porcentagemAplicada / 100)
      const valor_comissao = comissao_diaria * total_dias_evento
      total_comissoes += valor_comissao

      // Comissões por grupo: do mês quando existirem; senão as do cadastro.
      const gruposDoMes = comissoesGrupoMes[func.id]
      const comissoesGrupoCadastradas: ComissaoGrupo[] =
        gruposDoMes && gruposDoMes.length > 0 ? gruposDoMes : extrairComissoesGrupo(func)
      let comissoes_grupo: ComissaoGrupoRelatorio[] | undefined
      let faturamento_grupo_disponivel = false
      let aviso_grupo = ''

      if (comissoesGrupoCadastradas.length > 0) {
        const temFaturamento = Boolean(
          faturamentoPorGrupo && Object.keys(faturamentoPorGrupo).length > 0,
        )
        faturamento_grupo_disponivel = temFaturamento
        if (!temFaturamento) {
          aviso_grupo =
            'Faturamento por grupo não disponível: baixe os dados em "Produtos Vendidos por Usuário" para ver o valor por grupo. Os percentuais abaixo são só o cadastro, sem valor calculado.'
        }
        comissoes_grupo = comissoesGrupoCadastradas.map((cg) => {
          const fatGrupo = temFaturamento
            ? (faturamentoPorGrupo as Record<string, number>)[cg.grupo]
            : undefined
          const disponivel = typeof fatGrupo === 'number' && fatGrupo > 0
          const faturamentoGrupoTotal = disponivel ? fatGrupo * total_dias_evento : null
          const comissaoGrupo =
            faturamentoGrupoTotal !== null ? faturamentoGrupoTotal * (cg.porcentagem / 100) : null
          return {
            grupo: cg.grupo,
            porcentagem: cg.porcentagem,
            faturamento_grupo: faturamentoGrupoTotal,
            comissao_grupo: comissaoGrupo !== null ? Number(comissaoGrupo.toFixed(2)) : null,
            faturamento_disponivel: disponivel,
          }
        })
      }

      return {
        funcionario_id: func.id,
        nome: func.nome,
        porcentagem: porcentagemAplicada,
        porcentagem_do_mes: porcentagemDoMes,
        comissao_diaria: Number(comissao_diaria.toFixed(2)),
        valor_comissao: Number(valor_comissao.toFixed(2)),
        ...(comissoes_grupo ? { comissoes_grupo } : {}),
        ...(comissoesGrupoCadastradas.length > 0
          ? { faturamento_grupo_disponivel, aviso_grupo }
          : {}),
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
  // Faturamento por grupo: lido só dos dados já baixados no painel (sob
  // demanda), nunca consultando a API da TabletCloud aqui.
  const faturamentoPorGrupo = await buscarFaturamentoPorGrupo(params.mes, params.ano)
  // Percentuais do mês: lidos da configuração mensal, com fallback ao cadastro.
  const { obterComissoesMes } = await import('./comissoesMensais')
  const comissoesMes = await obterComissoesMes(params.mes, params.ano)
  const calculo = calcularComissoes(params, faturamentoPorGrupo, comissoesMes)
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
    // Normaliza os campos de comissão por grupo (registros salvos antes do
    // recurso podem não ter esses campos, ou o JSON pode ter vindo como string)
    itens = (itens || []).map((item) => {
      let grupos: ComissaoGrupoRelatorio[] = []
      const cg = (item as unknown as Record<string, unknown>).comissoes_grupo
      if (Array.isArray(cg)) {
        grupos = cg as ComissaoGrupoRelatorio[]
      } else if (typeof cg === 'string') {
        try {
          const parsed = JSON.parse(cg)
          if (Array.isArray(parsed)) grupos = parsed as ComissaoGrupoRelatorio[]
        } catch {
          /* ignored */
        }
      }
      return {
        ...item,
        comissoes_grupo: grupos.length > 0 ? grupos : undefined,
        faturamento_grupo_disponivel: Boolean(item.faturamento_grupo_disponivel),
        aviso_grupo: item.aviso_grupo || '',
      }
    })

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
