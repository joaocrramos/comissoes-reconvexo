import pb from '@/lib/pocketbase/client'

export interface ConfiguracoesOEM {
  username: string
  password?: string
  clientId?: string
  clientSecret?: string
}

export async function getConfiguracoes(): Promise<ConfiguracoesOEM> {
  try {
    const records = await pb.collection('configuracoes').getFullList()
    const map: Record<string, string> = {}
    for (const r of records) {
      map[r.chave] = r.valor || ''
    }
    return {
      username: map['tabletcloud_username'] || '',
      password: map['tabletcloud_password'] || '',
      clientId: map['tabletcloud_client_id'] || '',
      clientSecret: map['tabletcloud_client_secret'] || '',
    }
  } catch (err) {
    console.error('Erro ao buscar configurações:', err)
    return { username: '', password: '', clientId: '', clientSecret: '' }
  }
}

export async function salvarConfiguracao(chave: string, valor: string): Promise<void> {
  try {
    const existing = await pb
      .collection('configuracoes')
      .getFirstListItem(`chave = "${chave}"`)
      .catch(() => null)
    if (existing) {
      await pb.collection('configuracoes').update(existing.id, { valor })
    } else {
      await pb.collection('configuracoes').create({ chave, valor })
    }
  } catch (err) {
    console.error(`Erro ao salvar configuração ${chave}:`, err)
    throw err
  }
}

export async function salvarCredenciaisOEM(creds: ConfiguracoesOEM): Promise<void> {
  await salvarConfiguracao('tabletcloud_username', creds.username.trim())
  if (creds.password !== undefined) {
    await salvarConfiguracao('tabletcloud_password', creds.password)
  }
  if (creds.clientId !== undefined) {
    await salvarConfiguracao('tabletcloud_client_id', creds.clientId.trim())
  }
  if (creds.clientSecret !== undefined) {
    await salvarConfiguracao('tabletcloud_client_secret', creds.clientSecret.trim())
  }
}
