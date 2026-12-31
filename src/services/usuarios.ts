import pb from '@/lib/pocketbase/client'
import { extractFieldErrors } from '@/lib/pocketbase/errors'

export interface UsuarioSistema {
  id: string
  nome: string
  email: string
  perfil: 'admin' | 'comum'
  ativo: boolean
  created?: string
}

function mapear(record: Record<string, unknown>): UsuarioSistema {
  return {
    id: String(record.id),
    nome: (record.name as string) || (record.email as string) || '—',
    email: (record.email as string) || '',
    perfil: record.perfil === 'admin' ? 'admin' : 'comum',
    ativo: record.ativo !== false,
    created: record.created as string | undefined,
  }
}

export async function listarUsuarios(): Promise<UsuarioSistema[]> {
  const lista = await pb.collection('users').getFullList({
    sort: 'name',
    fields: 'id,name,email,perfil,ativo,created',
  })
  return lista.map(mapear)
}

export interface CriarUsuarioInput {
  nome: string
  email: string
  senha: string
  perfil: 'admin' | 'comum'
}

export async function criarUsuario(input: CriarUsuarioInput): Promise<UsuarioSistema> {
  try {
    const rec = await pb.collection('users').create({
      name: input.nome,
      email: input.email,
      password: input.senha,
      passwordConfirm: input.senha,
      perfil: input.perfil,
      ativo: true,
    })
    return mapear(rec)
  } catch (err) {
    const fieldErrors = extractFieldErrors(err)
    if (fieldErrors.email) throw new Error(fieldErrors.email)
    if (fieldErrors.password) throw new Error(fieldErrors.password)
    if (fieldErrors.name) throw new Error(fieldErrors.name)
    throw err
  }
}

/** Altera nome, perfil e/ou status ativo de um usuário (admin). */
export async function atualizarUsuario(
  id: string,
  dados: Partial<Pick<UsuarioSistema, 'nome' | 'perfil' | 'ativo'>>,
): Promise<void> {
  const body: Record<string, unknown> = {}
  if (dados.nome !== undefined) body.name = dados.nome
  if (dados.perfil !== undefined) body.perfil = dados.perfil
  if (dados.ativo !== undefined) body.ativo = dados.ativo
  await pb.collection('users').update(id, body)
}

/** Define uma nova senha para o usuário (reset pelo admin, via manageRule). */
export async function resetarSenha(id: string, novaSenha: string): Promise<void> {
  await pb.collection('users').update(id, { password: novaSenha, passwordConfirm: novaSenha })
}

export async function excluirUsuario(id: string): Promise<void> {
  await pb.collection('users').delete(id)
}
