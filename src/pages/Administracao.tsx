import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toast } from 'sonner'
import {
  AlertCircle,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  Save,
  ShieldCheck,
  User,
  UserCog,
  UserPlus,
  Users,
} from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  listarUsuarios,
  criarUsuario,
  atualizarUsuario,
  resetarSenha,
  excluirUsuario,
  UsuarioSistema,
} from '@/services/usuarios'
import { useAuth } from '@/hooks/use-auth'
import { getErrorMessage } from '@/lib/pocketbase/errors'

const novoUsuarioSchema = z.object({
  nome: z.string().min(2, 'Informe o nome (mínimo 2 caracteres)'),
  email: z.string().min(1, 'Informe o e-mail').email('E-mail inválido'),
  senha: z.string().min(8, 'A senha deve ter no mínimo 8 caracteres'),
  perfil: z.enum(['admin', 'comum']),
})
type NovoUsuarioFormValues = z.infer<typeof novoUsuarioSchema>

const novaSenhaSchema = z.object({
  novaSenha: z.string().min(8, 'A nova senha deve ter no mínimo 8 caracteres'),
  confirmacao: z.string().min(1, 'Confirme a nova senha'),
})
type NovaSenhaFormValues = z.infer<typeof novaSenhaSchema>

function CampoSenha({
  value,
  onChange,
  id,
  autoComplete,
  placeholder,
}: {
  value: string
  onChange: (v: string) => void
  id: string
  autoComplete: string
  placeholder: string
}) {
  const [visivel, setVisivel] = useState(false)
  return (
    <div className="relative">
      <Lock className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" aria-hidden="true" />
      <Input
        id={id}
        type={visivel ? 'text' : 'password'}
        className="pl-9 pr-10"
        placeholder={placeholder}
        autoComplete={autoComplete}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      <button
        type="button"
        onClick={() => setVisivel((v) => !v)}
        aria-label={visivel ? 'Ocultar senha' : 'Mostrar senha'}
        className="absolute right-3 top-2.5 text-muted-foreground hover:text-foreground"
      >
        {visivel ? (
          <EyeOff className="h-4 w-4" aria-hidden="true" />
        ) : (
          <Eye className="h-4 w-4" aria-hidden="true" />
        )}
      </button>
    </div>
  )
}

export default function AdministracaoPage() {
  const { usuario } = useAuth()
  const [usuarios, setUsuarios] = useState<UsuarioSistema[]>([])
  const [carregando, setCarregando] = useState(true)
  const [processandoId, setProcessandoId] = useState<string | null>(null)
  const [destinoSenha, setDestinoSenha] = useState<UsuarioSistema | null>(null)
  const [destinoExclusao, setDestinoExclusao] = useState<UsuarioSistema | null>(null)

  const novoForm = useForm<NovoUsuarioFormValues>({
    resolver: zodResolver(novoUsuarioSchema),
    defaultValues: { nome: '', email: '', senha: '', perfil: 'comum' },
  })

  const senhaForm = useForm<NovaSenhaFormValues>({
    resolver: zodResolver(novaSenhaSchema),
    defaultValues: { novaSenha: '', confirmacao: '' },
  })

  async function carregar() {
    try {
      setCarregando(true)
      setUsuarios(await listarUsuarios())
    } catch (err) {
      console.error('Erro ao listar usuários:', err)
      toast.error('Não foi possível carregar a lista de usuários.')
    } finally {
      setCarregando(false)
    }
  }

  useEffect(() => {
    document.title = 'Administração | Painel de Comissões TabletCloud'
    carregar()
  }, [])

  async function onCriarUsuario(values: NovoUsuarioFormValues) {
    try {
      await criarUsuario({
        nome: values.nome,
        email: values.email,
        senha: values.senha,
        perfil: values.perfil,
      })
      toast.success(`Usuário ${values.nome} criado com sucesso!`)
      novoForm.reset({ nome: '', email: '', senha: '', perfil: 'comum' })
      await carregar()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erro ao criar usuário.')
    }
  }

  async function alternarAtivo(u: UsuarioSistema) {
    setProcessandoId(u.id)
    try {
      await atualizarUsuario(u.id, { ativo: !u.ativo })
      toast.success(u.ativo ? `Usuário ${u.nome} desativado.` : `Usuário ${u.nome} reativado.`)
      await carregar()
    } catch (err) {
      toast.error(getErrorMessage(err) || 'Erro ao atualizar o usuário.')
    } finally {
      setProcessandoId(null)
    }
  }

  async function onResetarSenha(values: NovaSenhaFormValues) {
    if (!destinoSenha) return
    if (values.novaSenha !== values.confirmacao) {
      senhaForm.setError('confirmacao', { message: 'As senhas não coincidem' })
      return
    }
    try {
      await resetarSenha(destinoSenha.id, values.novaSenha)
      toast.success(`Senha de ${destinoSenha.nome} redefinida com sucesso!`)
      senhaForm.reset({ novaSenha: '', confirmacao: '' })
      setDestinoSenha(null)
    } catch (err) {
      toast.error(getErrorMessage(err) || 'Erro ao redefinir a senha.')
    }
  }

  async function onExcluir(u: UsuarioSistema) {
    setProcessandoId(u.id)
    try {
      await excluirUsuario(u.id)
      toast.success(`Usuário ${u.nome} removido.`)
      setDestinoExclusao(null)
      await carregar()
    } catch (err) {
      toast.error(getErrorMessage(err) || 'Erro ao remover o usuário.')
    } finally {
      setProcessandoId(null)
    }
  }

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold tracking-tight flex items-center gap-2">
          <UserCog className="h-7 w-7 text-primary" aria-hidden="true" />
          Administração de Usuários
        </h1>
        <p className="text-muted-foreground mt-1">
          Gerencie quem tem acesso ao painel: criar usuários, redefinir senhas, desativar ou remover
          contas.
        </p>
      </div>

      {/* Criar novo usuário */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <UserPlus className="h-5 w-5 text-primary" aria-hidden="true" />
            Criar novo usuário
          </CardTitle>
          <CardDescription>
            A conta já nasce ativa e pode fazer login imediatamente com o e-mail e a senha
            definidos.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Form {...novoForm}>
            <form onSubmit={novoForm.handleSubmit(onCriarUsuario)} className="space-y-4" noValidate>
              <div className="grid gap-4 md:grid-cols-2">
                <FormField
                  control={novoForm.control}
                  name="nome"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        Nome{' '}
                        <span aria-hidden="true" className="text-destructive">
                          *
                        </span>
                      </FormLabel>
                      <FormControl>
                        <div className="relative">
                          <User
                            className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground"
                            aria-hidden="true"
                          />
                          <Input
                            className="pl-9"
                            autoComplete="off"
                            placeholder="Nome completo"
                            {...field}
                          />
                        </div>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={novoForm.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        E-mail{' '}
                        <span aria-hidden="true" className="text-destructive">
                          *
                        </span>
                      </FormLabel>
                      <FormControl>
                        <div className="relative">
                          <Mail
                            className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground"
                            aria-hidden="true"
                          />
                          <Input
                            type="email"
                            className="pl-9"
                            autoComplete="off"
                            placeholder="usuario@empresa.com.br"
                            {...field}
                          />
                        </div>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={novoForm.control}
                  name="senha"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        Senha{' '}
                        <span aria-hidden="true" className="text-destructive">
                          *
                        </span>
                      </FormLabel>
                      <FormControl>
                        <CampoSenha
                          id="senha-novo-usuario"
                          value={field.value}
                          onChange={field.onChange}
                          autoComplete="new-password"
                          placeholder="Mínimo de 8 caracteres"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={novoForm.control}
                  name="perfil"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Perfil de acesso</FormLabel>
                      <FormControl>
                        <SelectPerfil value={field.value} onChange={field.onChange} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <div className="flex justify-end">
                <Button type="submit" disabled={novoForm.formState.isSubmitting}>
                  {novoForm.formState.isSubmitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <UserPlus className="h-4 w-4" aria-hidden="true" />
                  )}
                  Criar usuário
                </Button>
              </div>
            </form>
          </Form>
        </CardContent>
      </Card>

      {/* Lista de usuários */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Users className="h-5 w-5 text-primary" aria-hidden="true" />
            Usuários com acesso ({usuarios.length})
          </CardTitle>
          <CardDescription>
            Usuários desativados não conseguem mais fazer login, mas mantêm o cadastro.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {carregando ? (
            <div className="py-10 flex items-center justify-center text-muted-foreground">
              <Loader2 className="h-6 w-6 animate-spin" aria-hidden="true" />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/30">
                    <TableHead scope="col" className="font-semibold">
                      Nome
                    </TableHead>
                    <TableHead scope="col" className="font-semibold">
                      E-mail
                    </TableHead>
                    <TableHead scope="col" className="font-semibold text-center">
                      Perfil
                    </TableHead>
                    <TableHead scope="col" className="font-semibold text-center">
                      Situação
                    </TableHead>
                    <TableHead scope="col" className="font-semibold text-right">
                      Ações
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {usuarios.map((u) => {
                    const souEu = u.id === usuario?.id
                    const processando = processandoId === u.id
                    return (
                      <TableRow key={u.id}>
                        <TableCell className="font-medium">
                          {u.nome}
                          {souEu && (
                            <span className="ml-2 text-xs text-muted-foreground">(você)</span>
                          )}
                        </TableCell>
                        <TableCell className="text-sm">{u.email}</TableCell>
                        <TableCell className="text-center">
                          <Badge variant={u.perfil === 'admin' ? 'default' : 'secondary'}>
                            {u.perfil === 'admin' ? 'Admin' : 'Comum'}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-center">
                          <Badge variant={u.ativo ? 'outline' : 'destructive'}>
                            {u.ativo ? 'Ativo' : 'Desativado'}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-2 flex-wrap">
                            <div className="flex items-center gap-1.5">
                              <Switch
                                checked={u.ativo}
                                onCheckedChange={() => alternarAtivo(u)}
                                disabled={souEu || processando}
                                aria-label={
                                  u.ativo
                                    ? `Desativar usuário ${u.nome}`
                                    : `Reativar usuário ${u.nome}`
                                }
                              />
                              <span className="text-xs text-muted-foreground hidden sm:inline">
                                {u.ativo ? 'Ativo' : 'Inativo'}
                              </span>
                            </div>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                senhaForm.reset({ novaSenha: '', confirmacao: '' })
                                setDestinoSenha(u)
                              }}
                            >
                              <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                              Senha
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-destructive hover:text-destructive"
                              onClick={() => setDestinoExclusao(u)}
                              disabled={souEu || processando}
                            >
                              Remover
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    )
                  })}
                  {usuarios.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={5} className="text-center text-muted-foreground py-8">
                        Nenhum usuário encontrado.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Dialog: resetar senha */}
      <Dialog
        open={!!destinoSenha}
        onOpenChange={(open) => {
          if (!open) setDestinoSenha(null)
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <KeyRound className="h-5 w-5 text-primary" aria-hidden="true" />
              Redefinir senha
            </DialogTitle>
            <DialogDescription>
              Defina uma nova senha para <strong>{destinoSenha?.nome}</strong> (
              {destinoSenha?.email}
              ). A senha atual será substituída.
            </DialogDescription>
          </DialogHeader>
          <Form {...senhaForm}>
            <form
              onSubmit={senhaForm.handleSubmit(onResetarSenha)}
              className="space-y-4"
              noValidate
            >
              <FormField
                control={senhaForm.control}
                name="novaSenha"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      Nova senha{' '}
                      <span aria-hidden="true" className="text-destructive">
                        *
                      </span>
                    </FormLabel>
                    <FormControl>
                      <CampoSenha
                        id="nova-senha"
                        value={field.value}
                        onChange={field.onChange}
                        autoComplete="new-password"
                        placeholder="Mínimo de 8 caracteres"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={senhaForm.control}
                name="confirmacao"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      Confirmar nova senha{' '}
                      <span aria-hidden="true" className="text-destructive">
                        *
                      </span>
                    </FormLabel>
                    <FormControl>
                      <CampoSenha
                        id="confirmar-nova-senha"
                        value={field.value}
                        onChange={field.onChange}
                        autoComplete="new-password"
                        placeholder="Repita a nova senha"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setDestinoSenha(null)}>
                  Cancelar
                </Button>
                <Button type="submit" disabled={senhaForm.formState.isSubmitting}>
                  {senhaForm.formState.isSubmitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Save className="h-4 w-4" aria-hidden="true" />
                  )}
                  Salvar nova senha
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      {/* Dialog: confirmar exclusão */}
      <Dialog
        open={!!destinoExclusao}
        onOpenChange={(open) => {
          if (!open) setDestinoExclusao(null)
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertCircle className="h-5 w-5 text-destructive" aria-hidden="true" />
              Remover usuário
            </DialogTitle>
            <DialogDescription>
              Tem certeza de que deseja remover <strong>{destinoExclusao?.nome}</strong> (
              {destinoExclusao?.email})? Esta ação não pode ser desfeita — o usuário perderá
              definitivamente o acesso.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDestinoExclusao(null)}>
              Cancelar
            </Button>
            <Button
              variant="destructive"
              onClick={() => destinoExclusao && onExcluir(destinoExclusao)}
              disabled={processandoId === destinoExclusao?.id}
            >
              {processandoId === destinoExclusao?.id ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <AlertCircle className="h-4 w-4" aria-hidden="true" />
              )}
              Remover definitivamente
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Nota sobre proteção do último admin */}
      <Alert>
        <ShieldCheck className="h-4 w-4" aria-hidden="true" />
        <AlertTitle>Proteções ativas</AlertTitle>
        <AlertDescription>
          Você não pode desativar ou remover a si mesmo, e o servidor impede que o último
          administrador ativo do sistema perca o acesso ou deixe de ser admin.
        </AlertDescription>
      </Alert>
    </div>
  )
}

function SelectPerfil({
  value,
  onChange,
}: {
  value: 'admin' | 'comum'
  onChange: (v: 'admin' | 'comum') => void
}) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <input
          type="radio"
          id="perfil-comum"
          name="perfil"
          checked={value === 'comum'}
          onChange={() => onChange('comum')}
          className="h-4 w-4 accent-primary"
        />
        <Label htmlFor="perfil-comum" className="font-normal cursor-pointer">
          Comum — acessa todas as telas, exceto a Administração
        </Label>
      </div>
      <div className="flex items-center gap-2">
        <input
          type="radio"
          id="perfil-admin"
          name="perfil"
          checked={value === 'admin'}
          onChange={() => onChange('admin')}
          className="h-4 w-4 accent-primary"
        />
        <Label htmlFor="perfil-admin" className="font-normal cursor-pointer">
          Administrador — acessa tudo, incluindo a Administração
        </Label>
      </div>
    </div>
  )
}
