/**
 * Hook: camada de acesso do Painel de Comissões TabletCloud.
 *
 * 1. Bloqueia o login de usuários INATIVOS (campo `ativo = false` em `users`).
 * 2. Rota pública POST /backend/v1/usuarios/bootstrap — cria o PRIMEIRO
 *    administrador quando a coleção `users` está vazia (mesmo payload e mesma
 *    validação do painel de Administração). É a única forma de criar usuário
 *    sem estar logado: depois do 1º admin, somente admins criam usuários
 *    (via regra da coleção / rota autenticada).
 * 3. Protege o último admin ativo: não permite que ele fique inativo, perca o
 *    perfil admin ou seja removido (server-side, em onRecordUpdate/Delete).
 */

routerAdd('POST', '/backend/v1/usuarios/bootstrap', (e) => {
  // Rota PÚBLICA: usada apenas pelo primeiro acesso, quando ainda não existe
  // nenhum usuário. Depois disso, somente admins criam usuários (via regra da
  // coleção, a partir da tela de Administração).
  try {
    // Só cria admin se NÃO existir nenhum usuário ainda.
    const existentes = $app.findRecordsByFilter('users', 'id != ""', '', 1, 0)
    if (existentes.length > 0) {
      return e.json(403, {
        ok: false,
        error: 'Já existe um administrador cadastrado. Faça login para gerenciar usuários.',
      })
    }

    const info = e.requestInfo()
    const data = info.body || {}

    const nome = String(data.nome || '').trim()
    const email = String(data.email || '')
      .trim()
      .toLowerCase()
    const senha = String(data.senha || '')

    if (!nome || nome.length < 2) {
      return e.json(400, { ok: false, error: 'Informe o nome (mínimo 2 caracteres).' })
    }
    if (!email || email.indexOf('@') < 1) {
      return e.json(400, { ok: false, error: 'Informe um e-mail válido.' })
    }
    if (!senha || senha.length < 8) {
      return e.json(400, { ok: false, error: 'A senha deve ter no mínimo 8 caracteres.' })
    }

    try {
      $app.findAuthRecordByEmail('users', email)
      return e.json(400, { ok: false, error: 'Este e-mail já está cadastrado.' })
    } catch (_) {
      /* e-mail livre, segue */
    }

    const col = $app.findCollectionByNameOrId('users')
    const record = new Record(col)
    record.set('name', nome)
    record.setEmail(email)
    record.setPassword(senha)
    record.setVerified(true)
    record.set('perfil', 'admin')
    record.set('ativo', true)
    $app.save(record)

    return e.json(200, {
      ok: true,
      id: record.id,
      email: record.email(),
      nome: record.getString('name'),
    })
  } catch (err) {
    return e.json(500, {
      ok: false,
      error: 'Erro ao criar o administrador inicial: ' + (err.message || String(err)),
    })
  }
})

routerAdd('GET', '/backend/v1/usuarios/existe-admin', (e) => {
  try {
    const existentes = $app.findRecordsByFilter('users', 'id != ""', '', 1, 0)
    return e.json(200, { ok: true, existe_admin: existentes.length > 0 })
  } catch (err) {
    return e.json(500, {
      ok: false,
      error: 'Erro ao verificar usuários: ' + (err.message || String(err)),
    })
  }
})

// Proteção do último admin ativo: se a mudança deixar o usuário inativo ou
// tirar seu perfil admin, e ele for o ÚNICO admin ativo, bloqueia (server-side).
// Tudo inline: o JSVM do PocketBase não expõe funções top-level aos callbacks.
onRecordUpdate((e) => {
  const novoPerfil = e.record.getString('perfil')
  const novoAtivo = e.record.getBool('ativo')
  const ficouSemAcesso = novoPerfil !== 'admin' || novoAtivo === false

  if (ficouSemAcesso) {
    const outrosAdmins = $app.findRecordsByFilter(
      'users',
      "perfil = 'admin' && ativo = true && id != '" + e.record.id + "'",
      '',
      1,
      0,
    )
    if (outrosAdmins.length === 0) {
      throw new ForbiddenError(
        'Não é possível desativar ou remover o perfil do último administrador ativo do sistema.',
      )
    }
  }
  e.next()
}, 'users')

onRecordDelete((e) => {
  const outrosAdmins = $app.findRecordsByFilter(
    'users',
    "perfil = 'admin' && ativo = true && id != '" + e.record.id + "'",
    '',
    1,
    0,
  )
  if (outrosAdmins.length === 0) {
    throw new ForbiddenError('Não é possível remover o último administrador ativo do sistema.')
  }
  e.next()
}, 'users')

// Bloqueia o login (com e-mail/senha ou OAuth2) de usuários desativados.
onRecordAuthRequest((e) => {
  if (!e.record.getBool('ativo')) {
    throw new ForbiddenError('Sua conta está desativada. Fale com um administrador do painel.')
  }
  e.next()
}, 'users')
