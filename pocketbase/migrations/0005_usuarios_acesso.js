/**
 * Migration 0005 — Camada de acesso do painel.
 *
 * 1. Adiciona em `users`:
 *    - perfil (select: "admin" | "comum")  — default no código: admin para o 1º usuário
 *    - ativo (bool, não-required)          — false impede login
 * 2. Ajusta as regras da coleção `users`:
 *    - Atualização própria: qualquer campo pessoal pode ser alterado, EXCETO
 *      perfil/ativo (que só o admin muda) — regra com @request.body.:changed.
 *    - Admin: lista/cria/edita/desativa/reseta senha/remove outros usuários.
 *    - Create: fechado depois que já existe um usuário (o 1º admin é criado
 *      pelo próprio front via esta rota pública, enquanto a coleção está vazia).
 * 3. Cria a rota de bootstrap NÃO aqui (rotas são hooks), mas o índice de
 *    email único nativo já existe.
 */

migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('users')

    // --- Campos novos (com guard, caso a migration rode novamente) ---
    if (!col.fields.getByName('perfil')) {
      col.fields.add(
        new SelectField({
          name: 'perfil',
          values: ['admin', 'comum'],
          maxSelect: 1,
        }),
      )
    }
    if (!col.fields.getByName('ativo')) {
      col.fields.add(new BoolField({ name: 'ativo' }))
    }

    // --- Regras ---
    // Self-update: não pode mexer em perfil/ativo de si mesmo.
    col.updateRule =
      'id = @request.auth.id && @request.body.perfil:changed = false && @request.body.ativo:changed = false'
    // Admin pode tudo sobre qualquer usuário (incluindo se mesmo).
    col.listRule = "@request.auth.perfil = 'admin'"
    col.viewRule = "id = @request.auth.id || @request.auth.perfil = 'admin'"
    col.updateAdminRule =
      "@request.auth.perfil = 'admin' && (@request.auth.id != id || @request.body.perfil:changed = false)"
    col.deleteRule = "@request.auth.perfil = 'admin' && id != @request.auth.id"
    // Create: liberado APENAS enquanto não existe nenhum usuário (bootstrap do 1º admin).
    col.createRule = '@collection.users.id:length = 0'

    app.save(col)
  },
  (app) => {
    const col = app.findCollectionByNameOrId('users')
    col.listRule = 'id = @request.auth.id'
    col.viewRule = 'id = @request.auth.id'
    col.createRule = ''
    col.updateRule = 'id = @request.auth.id'
    col.deleteRule = 'id = @request.auth.id'
    app.save(col)
  },
)
