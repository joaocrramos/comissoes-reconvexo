import pb from '@/lib/pocketbase/client'

/**
 * Comissão por grupo de produto da TabletCloud.
 * Cada item vincula o NOME do grupo (como vem de grupoprodutos/get) ao %
 * de comissão do funcionário para o faturamento daquele grupo.
 */
export interface ComissaoGrupo {
  grupo: string
  porcentagem: number
}

export interface Funcionario {
  id: string
  nome: string
  porcentagem_comissao: number
  comissoes_grupo: ComissaoGrupo[]
  ativo: boolean
  created?: string
  updated?: string
}

export interface FuncionarioInput {
  nome: string
  porcentagem_comissao: number
  comissoes_grupo?: ComissaoGrupo[]
  ativo?: boolean
}

/** Lê o campo JSON `comissoes_grupo` de um registro PocketBase com segurança. */
function parseComissoesGrupo(raw: unknown): ComissaoGrupo[] {
  let lista: unknown = raw
  if (typeof raw === 'string') {
    try {
      lista = JSON.parse(raw)
    } catch {
      return []
    }
  }
  if (!Array.isArray(lista)) return []
  return lista
    .map((item) => {
      const obj = item as Record<string, unknown>
      const grupo = typeof obj?.grupo === 'string' ? obj.grupo : ''
      const porcentagem = Number(obj?.porcentagem)
      if (!grupo || isNaN(porcentagem) || porcentagem < 0 || porcentagem > 100) return null
      return { grupo, porcentagem } as ComissaoGrupo
    })
    .filter((c): c is ComissaoGrupo => c !== null)
}

async function toFuncionario(record: RecordLike): Promise<Funcionario> {
  return {
    id: record.id,
    nome: record.nome,
    porcentagem_comissao: Number(record.porcentagem_comissao),
    comissoes_grupo: parseComissoesGrupo(record.comissoes_grupo),
    ativo: record.ativo !== false,
    created: record.created,
    updated: record.updated,
  }
}

type RecordLike = Record<string, any> & { id: string }

export async function listarFuncionarios(): Promise<Funcionario[]> {
  const records = await pb.collection('funcionarios').getFullList({
    sort: 'nome',
  })
  return Promise.all(records.map((record) => toFuncionario(record)))
}

export async function criarFuncionario(data: FuncionarioInput): Promise<Funcionario> {
  const record = await pb.collection('funcionarios').create({
    nome: data.nome.trim(),
    porcentagem_comissao: data.porcentagem_comissao,
    comissoes_grupo: data.comissoes_grupo ?? [],
    ativo: data.ativo ?? true,
  })
  return toFuncionario(record)
}

export async function atualizarFuncionario(
  id: string,
  data: Partial<FuncionarioInput>,
): Promise<Funcionario> {
  const payload: Record<string, unknown> = {}
  if (data.nome !== undefined) payload.nome = data.nome.trim()
  if (data.porcentagem_comissao !== undefined)
    payload.porcentagem_comissao = data.porcentagem_comissao
  if (data.comissoes_grupo !== undefined) payload.comissoes_grupo = data.comissoes_grupo
  if (data.ativo !== undefined) payload.ativo = data.ativo

  const record = await pb.collection('funcionarios').update(id, payload)
  return toFuncionario(record)
}

export async function excluirFuncionario(id: string): Promise<void> {
  await pb.collection('funcionarios').delete(id)
}
