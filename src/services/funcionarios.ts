import pb from '@/lib/pocketbase/client'

export interface Funcionario {
  id: string
  nome: string
  porcentagem_comissao: number
  ativo: boolean
  created?: string
  updated?: string
}

export interface FuncionarioInput {
  nome: string
  porcentagem_comissao: number
  ativo?: boolean
}

export async function listarFuncionarios(): Promise<Funcionario[]> {
  const records = await pb.collection('funcionarios').getFullList({
    sort: 'nome',
  })
  return records.map((r) => ({
    id: r.id,
    nome: r.nome,
    porcentagem_comissao: Number(r.porcentagem_comissao),
    ativo: r.ativo !== false,
    created: r.created,
    updated: r.updated,
  }))
}

export async function criarFuncionario(data: FuncionarioInput): Promise<Funcionario> {
  const record = await pb.collection('funcionarios').create({
    nome: data.nome.trim(),
    porcentagem_comissao: data.porcentagem_comissao,
    ativo: data.ativo ?? true,
  })
  return {
    id: record.id,
    nome: record.nome,
    porcentagem_comissao: Number(record.porcentagem_comissao),
    ativo: record.ativo !== false,
    created: record.created,
    updated: record.updated,
  }
}

export async function atualizarFuncionario(
  id: string,
  data: Partial<FuncionarioInput>,
): Promise<Funcionario> {
  const payload: Record<string, unknown> = {}
  if (data.nome !== undefined) payload.nome = data.nome.trim()
  if (data.porcentagem_comissao !== undefined)
    payload.porcentagem_comissao = data.porcentagem_comissao
  if (data.ativo !== undefined) payload.ativo = data.ativo

  const record = await pb.collection('funcionarios').update(id, payload)
  return {
    id: record.id,
    nome: record.nome,
    porcentagem_comissao: Number(record.porcentagem_comissao),
    ativo: record.ativo !== false,
    created: record.created,
    updated: record.updated,
  }
}

export async function excluirFuncionario(id: string): Promise<void> {
  await pb.collection('funcionarios').delete(id)
}
