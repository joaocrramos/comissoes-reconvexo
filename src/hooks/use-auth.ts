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

/** Verifica (server-side) se já existe algum usuário cadastrado. */
export async function existeAdmin(): Promise<boolean> {
  try {
    const res = await fetch(
      `${import.meta.env.VITE_POCKETBASE_URL}/backend/v1/usuarios/existe-admin`,
    )
    const data = await res.json()
    return Boolean(data?.existe_admin)
  } catch {
    // Sem resposta do servidor, assume que já existe admin (não mostra a tela de criação).
    return true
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

export function useAuth(): AuthState {
  const [, setTick] = useState(0)

  useEffect(() => {
    const listener = () => setTick((t) => t + 1)
    stateListeners.add(listener)
    return () => {
      stateListeners.delete(listener)
    }
  }, [])

  async function verificarPrimeiroAcesso() {
    if (usuarioAtual()) return false
    try {
      return await existeAdmin()
    } catch {
      return true
    }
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
    usuario: usuarioAtual(),
    carregando: false,
    primeiroAcesso,
    isAdmin: usuarioAtual()?.perfil === 'admin',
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
        pb.authStore.save(model.id, { ...model, perfil })
        notificar()
      }
    },
  }
}
