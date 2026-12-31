/**
 * Migration 0007 — Criação de usuários pelo admin.
 *
 * A coleção `users` fica com createRule aberta SOMENTE para admins
 * autenticados (a tela de Administração cria usuários direto pela SDK).
 * O bootstrap do 1º admin continua pela rota pública /usuarios/bootstrap,
 * que salva server-side e não passa pelas regras da coleção.
 */

migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('users')
    col.createRule = "@request.auth.perfil = 'admin'"
    app.save(col)
  },
  (app) => {
    const col = app.findCollectionByNameOrId('users')
    col.createRule = null
    app.save(col)
  },
)
