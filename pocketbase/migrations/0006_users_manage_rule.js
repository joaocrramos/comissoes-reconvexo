/**
 * Migration 0006 — Regra "manage" da coleção `users`.
 *
 * A regra manage é o que permite a um usuário logado alterar e-mail/senha
 * (campos sensíveis) de OUTRO usuário — necessária para o painel de
 * Administração (reset de senha). Fechada ao público: somente admin.
 * Aproveita para travar o create de `users` (superuser/server-side apenas):
 * o 1º admin é criado pela rota /backend/v1/usuarios/bootstrap, que salva
 * server-side e não passa pelas regras da coleção.
 */

migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('users')
    col.manageRule = "@request.auth.perfil = 'admin'"
    col.createRule = null
    app.save(col)
  },
  (app) => {
    const col = app.findCollectionByNameOrId('users')
    col.manageRule = ''
    col.createRule = ''
    app.save(col)
  },
)
