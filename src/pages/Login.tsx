import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toast } from 'sonner'
import {
  AlertCircle,
  Sparkles,
  LogIn,
  UserPlus,
  Eye,
  EyeOff,
  Loader2,
  User,
  Mail,
  Lock,
  ShieldCheck,
} from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { useAuth, existeAdmin } from '@/hooks/use-auth'
import { getErrorMessage } from '@/lib/pocketbase/errors'

const loginSchema = z.object({
  email: z.string().min(1, 'Informe o e-mail').email('E-mail inválido'),
  senha: z.string().min(1, 'Informe a senha'),
})
type LoginFormValues = z.infer<typeof loginSchema>

const adminSchema = z.object({
  nome: z.string().min(2, 'Informe o nome (mínimo 2 caracteres)'),
  email: z.string().min(1, 'Informe o e-mail').email('E-mail inválido'),
  senha: z.string().min(8, 'A senha deve ter no mínimo 8 caracteres'),
  confirmacao: z.string().min(1, 'Confirme a senha'),
})
type AdminFormValues = z.infer<typeof adminSchema>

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

export default function LoginPage() {
  const { entrar, criarAdminInicial } = useAuth()
  const [modo, setModo] = useState<'login' | 'primeiro-acesso' | 'verificando'>('verificando')
  const [erroVerificacao, setErroVerificacao] = useState<string | null>(null)
  const [verificando, setVerificando] = useState(true)
  const [tentativa, setTentativa] = useState(0)

  const loginForm = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', senha: '' },
  })

  const adminForm = useForm<AdminFormValues>({
    resolver: zodResolver(adminSchema),
    defaultValues: { nome: '', email: '', senha: '', confirmacao: '' },
  })

  // A verificação NUNCA decide silenciosamente: se falhar (rede, rota 404/500),
  // mostra o erro com um botão "Tentar novamente" em vez de esconder a opção
  // de criar o administrador atrás do formulário comum de login.
  useEffect(() => {
    document.title = 'Acesso | Painel de Comissões TabletCloud'
    let ativo = true
    async function verificar() {
      setVerificando(true)
      setErroVerificacao(null)
      const r = await existeAdmin()
      if (!ativo) return
      if (r.estado === 'erro') {
        setErroVerificacao(r.mensagem)
        setModo('login')
      } else {
        setModo(r.existe ? 'login' : 'primeiro-acesso')
      }
      setVerificando(false)
    }
    verificar()
    return () => {
      ativo = false
    }
  }, [tentativa])

  async function onLogin(values: LoginFormValues) {
    try {
      await entrar(values.email, values.senha)
      toast.success('Bem-vindo!')
    } catch (err) {
      const msg = getErrorMessage(err)
      loginForm.setError('root', {
        message:
          msg.includes('Failed to authenticate') || msg.includes('autenticar')
            ? 'E-mail ou senha incorretos.'
            : msg,
      })
    }
  }

  async function onCriarAdmin(values: AdminFormValues) {
    if (values.senha !== values.confirmacao) {
      adminForm.setError('confirmacao', { message: 'As senhas não coincidem' })
      return
    }
    try {
      await criarAdminInicial(values.nome, values.email, values.senha)
      toast.success('Administrador criado. Bem-vindo!')
    } catch (err) {
      adminForm.setError('root', {
        message: err instanceof Error ? err.message : 'Erro ao criar o administrador.',
      })
    }
  }

  if (modo === 'verificando') {
    return (
      <div className="min-h-[60dvh] flex items-center justify-center text-muted-foreground">
        <Loader2 className="h-6 w-6 animate-spin" aria-hidden="true" />
      </div>
    )
  }

  const verificarDeNovo = () => setTentativa((t) => t + 1)

  return (
    <div className="min-h-[70dvh] flex items-center justify-center px-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
            <Sparkles className="h-6 w-6" aria-hidden="true" />
          </div>
          <CardTitle className="text-xl font-bold">
            {modo === 'primeiro-acesso' ? 'Criar administrador' : 'Painel de Comissões'}
          </CardTitle>
          <CardDescription>
            {modo === 'primeiro-acesso'
              ? 'Este é o primeiro acesso. Crie a conta do administrador para começar a usar o painel.'
              : 'TabletCloud — entre com seu e-mail e senha para acessar o sistema.'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {erroVerificacao && (
            <Alert variant="destructive" className="mb-4">
              <AlertCircle className="h-4 w-4" aria-hidden="true" />
              <AlertTitle>Falha na verificação do primeiro acesso</AlertTitle>
              <AlertDescription className="flex flex-col gap-2">
                <span>{erroVerificacao}</span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="self-start"
                  disabled={verificando}
                  onClick={verificarDeNovo}
                >
                  {verificando ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  )}
                  Tentar novamente
                </Button>
              </AlertDescription>
            </Alert>
          )}
          {modo === 'login' ? (
            <Form {...loginForm}>
              <form onSubmit={loginForm.handleSubmit(onLogin)} className="space-y-4" noValidate>
                {loginForm.formState.errors.root && (
                  <Alert variant="destructive">
                    <AlertCircle className="h-4 w-4" aria-hidden="true" />
                    <AlertTitle>Erro</AlertTitle>
                    <AlertDescription>{loginForm.formState.errors.root.message}</AlertDescription>
                  </Alert>
                )}
                <FormField
                  control={loginForm.control}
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
                            placeholder="voce@empresa.com.br"
                            autoComplete="email"
                            {...field}
                          />
                        </div>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={loginForm.control}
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
                          id="senha-login"
                          value={field.value}
                          onChange={field.onChange}
                          autoComplete="current-password"
                          placeholder="Sua senha"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <Button
                  type="submit"
                  className="w-full"
                  disabled={loginForm.formState.isSubmitting}
                >
                  {loginForm.formState.isSubmitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <LogIn className="h-4 w-4" aria-hidden="true" />
                  )}
                  Entrar
                </Button>
              </form>
            </Form>
          ) : (
            <Form {...adminForm}>
              <form
                onSubmit={adminForm.handleSubmit(onCriarAdmin)}
                className="space-y-4"
                noValidate
              >
                {adminForm.formState.errors.root && (
                  <Alert variant="destructive">
                    <AlertCircle className="h-4 w-4" aria-hidden="true" />
                    <AlertTitle>Erro</AlertTitle>
                    <AlertDescription>{adminForm.formState.errors.root.message}</AlertDescription>
                  </Alert>
                )}
                <Alert>
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  <AlertDescription>
                    Esta conta terá perfil de administrador e poderá gerenciar os demais usuários.
                  </AlertDescription>
                </Alert>
                <FormField
                  control={adminForm.control}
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
                          <Input className="pl-9" autoComplete="name" {...field} />
                        </div>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={adminForm.control}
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
                          <Input type="email" className="pl-9" autoComplete="email" {...field} />
                        </div>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={adminForm.control}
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
                          id="senha-admin"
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
                  control={adminForm.control}
                  name="confirmacao"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        Confirmar senha{' '}
                        <span aria-hidden="true" className="text-destructive">
                          *
                        </span>
                      </FormLabel>
                      <FormControl>
                        <CampoSenha
                          id="confirmacao-admin"
                          value={field.value}
                          onChange={field.onChange}
                          autoComplete="new-password"
                          placeholder="Repita a senha"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <Button
                  type="submit"
                  className="w-full"
                  disabled={adminForm.formState.isSubmitting}
                >
                  {adminForm.formState.isSubmitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <UserPlus className="h-4 w-4" aria-hidden="true" />
                  )}
                  Criar administrador
                </Button>
              </form>
            </Form>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
