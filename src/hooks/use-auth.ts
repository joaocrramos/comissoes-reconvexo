import { useEffect, useState } from 'react'
import pb from '@/lib/pocketbase/client'

export type Perfil = 'admin' | 'comum'

export interface UsuarioLogado {
  id: string
  nome: string
  email: string
  perfil: Perfil
}

export function usuarioAtual(): UsuarioLogado | null {
  const model = pb.authStore.record
  if (!model || !model.id) return null
  return {
    id: model.id,
    nome: (model.name as string) || model.email,
    email: model.email as string,
    perfil: model.perfil === 'admin' ? 'admin' : 'comum',
  }
}

export interface AuthState {
  usuario: UsuarioLogado | null
  carregando: boolean
  /** true enquanto a coleção users ainda está vazia (primeiro acesso) */
  primeiroAcesso: boolean
  isAdmin: boolean
  entrar: (email: string, senha: string) => Promise<void>
  sair: () => void
  criarAdminInicial: (nome: string, email: string, senha: string) => Promise<void>
  atualizarPerfil: (perfil: Perfil) => void
}

const stateListeners = new Set<() => void>()

function notificar() {
  for (const listener of stateListeners) listener()
}

// Mantém todos os componentes em sincronia com o authStore do PocketBase.
pb.authStore.onChange(() => notificar(), false)

export type ExisteAdminResultado =
  | { estado: 'ok'; existe: boolean }
  | { estado: 'erro'; mensagem: string }

/** Verifica (server-side) se já existe algum usuário cadastrado.
 *  Nunca lança: devolve 'erro' quando a verificação falha (rede/rota),
 *  para a tela poder mostrar o problema em vez de esconder a opção. */
export async function existeAdmin(): Promise<ExisteAdminResultado> {
  const url = `${import.meta.env.VITE_POCKETBASE_URL}/backend/v1/usuarios/existe-admin`
  try {
    const res = await fetch(url)
    if (!res.ok) {
      return { estado: 'erro', mensagem: `Servidor respondeu ${res.status} ao verificar usuários.` }
    }
    const data = await res.json()
    return { estado: 'ok', existe: Boolean(data?.existe_admin) }
  } catch {
    // Uma resposta 200 que não é JSON (ex.: HTML do frontend) cai aqui: sinal
    // clássico de VITE_POCKETBASE_URL apontando para o host errado.
    return {
      estado: 'erro',
      mensagem:
        'Não foi possível verificar o primeiro acesso (resposta inválida do servidor). ' +
        'Confira a configuração VITE_POCKETBASE_URL do app.',
    }
  }
}

export async function criarAdminInicial(nome: string, email: string, senha: string) {
  const res = await fetch(`${import.meta.env.VITE_POCKETBASE_URL}/backend/v1/usuarios/bootstrap`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ nome, email, senha }),
  })
  const data = await res.json().catch(() => null)
  if (!res.ok || !data?.ok) {
    throw new Error(data?.error || 'Não foi possível criar o administrador.')
  }
  // Já autentica a conta recém-criada.
  await pb.collection('users').authWithPassword(email, senha)
}

/** Assina o authStore do PocketBase e devolve o estado mínimo de sessão.
 *  `carregando` fica true só até o authStore terminar de hidratar do
 *  localStorage (restauração síncrona do SDK), para que os guards
 *  (RequireAuth/RequireAdmin) não redirecionem para /login antes de a
 *  sessão ser restaurada. */
export function useAuthSync() {
  const [, setTick] = useState(0)
  const [carregando, setCarregando] = useState(true)

  useEffect(() => {
    const listener = () => setTick((t) => t + 1)
    stateListeners.add(listener)
    setCarregando(false)
    return () => {
      stateListeners.delete(listener)
    }
  }, [])

  return { usuario: usuarioAtual(), carregando }
}

export function useAuth(): AuthState {
  const { usuario, carregando } = useAuthSync()

  async function verificarPrimeiroAcesso() {
    if (usuarioAtual()) return true
    const r = await existeAdmin()
    // Em caso de erro na verificação, assume que existe admin (não expõe
    // o formulário de criação por acidente em telas que usam este estado).
    return r.estado === 'ok' ? r.existe : true
  }

  const [primeiroAcesso, setPrimeiroAcesso] = useState(false)

  useEffect(() => {
    let ativo = true
    verificarPrimeiroAcesso().then((existe) => {
      if (ativo) setPrimeiroAcesso(!existe)
    })
    return () => {
      ativo = false
    }
  }, [])

  return {
    usuario,
    carregando,
    primeiroAcesso,
    isAdmin: usuario?.perfil === 'admin',
    entrar: async (email, senha) => {
      await pb.collection('users').authWithPassword(email, senha)
      notificar()
    },
    sair: () => {
      pb.authStore.clear()
      notificar()
    },
    criarAdminInicial,
    atualizarPerfil: (perfil: Perfil) => {
      const model = pb.authStore.record
      if (model) {
        // save(token, record): o primeiro parâmetro é o token de auth.
        pb.authStore.save(pb.authStore.token, { ...model, perfil })
        notificar()
      }
    },
  }
}
