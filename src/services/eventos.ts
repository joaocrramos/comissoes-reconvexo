import pb from '@/lib/pocketbase/client'

export interface EventosMes {
  id: string
  mes: number
  ano: number
  houve_eventos: boolean
  dias_evento: number[]
  created?: string
  updated?: string
}

export async function obterEventosMes(mes: number, ano: number): Promise<EventosMes | null> {
  try {
    const record = await pb
      .collection('eventos_mes')
      .getFirstListItem(`mes = ${mes} && ano = ${ano}`)
      .catch(() => null)
    if (!record) return null

    let dias: number[] = []
    if (Array.isArray(record.dias_evento)) {
      dias = record.dias_evento
    } else if (typeof record.dias_evento === 'string') {
      try {
        const parsed = JSON.parse(record.dias_evento)
        if (Array.isArray(parsed)) dias = parsed
      } catch {
        /* intentionally ignored */
      }
    }

    return {
      id: record.id,
      mes: Number(record.mes),
      ano: Number(record.ano),
      houve_eventos: Boolean(record.houve_eventos),
      dias_evento: dias,
      created: record.created,
      updated: record.updated,
    }
  } catch (err) {
    console.error('Erro ao buscar eventos do mês:', err)
    return null
  }
}

export async function salvarEventosMes(
  mes: number,
  ano: number,
  houve_eventos: boolean,
  dias_evento: number[],
): Promise<EventosMes> {
  // Ordena e remove duplicados
  const diasLimpos = Array.from(new Set(dias_evento)).sort((a, b) => a - b)
  const existing = await pb
    .collection('eventos_mes')
    .getFirstListItem(`mes = ${mes} && ano = ${ano}`)
    .catch(() => null)

  const payload = {
    mes,
    ano,
    houve_eventos,
    dias_evento: houve_eventos ? diasLimpos : [],
  }

  if (existing) {
    const updated = await pb.collection('eventos_mes').update(existing.id, payload)
    return {
      id: updated.id,
      mes: Number(updated.mes),
      ano: Number(updated.ano),
      houve_eventos: Boolean(updated.houve_eventos),
      dias_evento: houve_eventos ? diasLimpos : [],
      created: updated.created,
      updated: updated.updated,
    }
  } else {
    const created = await pb.collection('eventos_mes').create(payload)
    return {
      id: created.id,
      mes: Number(created.mes),
      ano: Number(created.ano),
      houve_eventos: Boolean(created.houve_eventos),
      dias_evento: houve_eventos ? diasLimpos : [],
      created: created.created,
      updated: created.updated,
    }
  }
}
