import { useState, useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toast } from 'sonner'
import {
  KeyRound,
  CheckCircle2,
  AlertCircle,
  Eye,
  EyeOff,
  Building2,
  Lock,
  User,
  ShieldCheck,
  HelpCircle,
  Sparkles,
} from 'lucide-react'

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { getConfiguracoes, salvarCredenciaisOEM } from '@/services/configuracoes'
import { testarConexaoTabletCloud } from '@/services/faturamentos'

const configSchema = z.object({
  username: z.string().min(1, 'Informe o login/usuário da OEM na TabletCloud'),
  password: z.string().min(1, 'Informe a senha da OEM na TabletCloud'),
  clientId: z.string().min(1, 'Informe o client_id (código da empresa) fornecido pela TabletCloud'),
  token: z.string().min(1, 'Informe o token/senha de acesso fornecido pela TabletCloud'),
})

type ConfigFormValues = z.infer<typeof configSchema>

export default function ConfiguracoesPage() {
  const [carregando, setCarregando] = useState(true)
  const [salvando, setSalvando] = useState(false)
  const [testando, setTestando] = useState(false)
  const [senhaVisivel, setSenhaVisivel] = useState(false)
  const [tokenVisivel, setTokenVisivel] = useState(false)
  const [statusConexao, setStatusConexao] = useState<{
    tipo: 'sucesso' | 'erro' | null
    mensagem: string
  }>({ tipo: null, mensagem: '' })

  const form = useForm<ConfigFormValues>({
    resolver: zodResolver(configSchema),
    defaultValues: {
      username: '',
      password: '',
      clientId: '',
      token: '',
    },
  })

  useEffect(() => {
    document.title = 'Configurações OEM | Painel de Comissões'
    async function carregar() {
      try {
        setCarregando(true)
        const creds = await getConfiguracoes()
        form.reset({
          username: creds.username || '',
          password: creds.password || '',
          clientId: creds.clientId || '',
          token: creds.token || '',
        })
      } catch (err) {
        console.error('Erro ao carregar configurações:', err)
        toast.error('Não foi possível carregar as configurações salvas.')
      } finally {
        setCarregando(false)
      }
    }
    carregar()
  }, [form])

  async function onSubmit(values: ConfigFormValues) {
    try {
      setSalvando(true)
      setStatusConexao({ tipo: null, mensagem: '' })
      await salvarCredenciaisOEM({
        username: values.username,
        password: values.password,
        clientId: values.clientId,
        token: values.token,
      })
      toast.success('Credenciais da OEM salvas com sucesso!')
    } catch (err) {
      console.error('Erro ao salvar credenciais:', err)
      toast.error('Erro ao salvar credenciais no banco de dados.')
    } finally {
      setSalvando(false)
    }
  }

  async function handleTestarConexao() {
    const valores = form.getValues()
    const res = await testarConexaoTabletCloud({
      username: valores.username,
      password: valores.password,
      clientId: valores.clientId,
      token: valores.token,
    })

    if (res.ok) {
      setStatusConexao({
        tipo: 'sucesso',
        mensagem: res.message || 'Conexão com a TabletCloud autorizada com sucesso!',
      })
      toast.success('Conexão com a TabletCloud validada com sucesso!')
    } else {
      setStatusConexao({
        tipo: 'erro',
        mensagem: res.error || 'Credenciais recusadas pela TabletCloud.',
      })
      toast.error(`Falha no teste: ${res.error}`)
    }
  }

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold tracking-tight flex items-center gap-2">
          <KeyRound className="h-7 w-7 text-primary" aria-hidden="true" />
          Configurações da OEM TabletCloud
        </h1>
        <p className="text-muted-foreground mt-1">
          Informe as credenciais de acesso fornecidas pela TabletCloud para baixar automaticamente o
          relatório de faturamento mensal.
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        <div className="md:col-span-2 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Credenciais de Autenticação OEM</CardTitle>
              <CardDescription>
                Utilizadas para gerar o Bearer Token no endpoint de autenticação da TabletCloud (
                <code>api.tabletcloud.com.br/token</code>): login, senha, <code>client_id</code>{' '}
                (código da empresa) e <code>client_secret</code> (token/senha de acesso).
              </CardDescription>
            </CardHeader>
            <CardContent>
              {carregando ? (
                <div className="py-8 text-center text-muted-foreground">
                  Carregando configurações...
                </div>
              ) : (
                <Form {...form}>
                  <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5" noValidate>
                    <FormField
                      control={form.control}
                      name="username"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>
                            Login / Usuário da OEM{' '}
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
                                placeholder="ex: seu_usuario_oem"
                                autoComplete="off"
                                className="pl-9"
                                required
                                {...field}
                              />
                            </div>
                          </FormControl>
                          <FormDescription>
                            Usuário cadastrado no portal OEM da TabletCloud.
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="password"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>
                            Senha da OEM{' '}
                            <span aria-hidden="true" className="text-destructive">
                              *
                            </span>
                          </FormLabel>
                          <FormControl>
                            <div className="relative">
                              <Lock
                                className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground"
                                aria-hidden="true"
                              />
                              <Input
                                type={senhaVisivel ? 'text' : 'password'}
                                placeholder="••••••••••••"
                                autoComplete="off"
                                className="pl-9 pr-10"
                                required
                                {...field}
                              />
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="absolute right-0 top-0 h-10 w-10 text-muted-foreground hover:text-foreground"
                                aria-label={senhaVisivel ? 'Ocultar senha' : 'Exibir senha'}
                                onClick={() => setSenhaVisivel(!senhaVisivel)}
                              >
                                {senhaVisivel ? (
                                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                                ) : (
                                  <Eye className="h-4 w-4" aria-hidden="true" />
                                )}
                              </Button>
                            </div>
                          </FormControl>
                          <FormDescription>
                            Senha de acesso da sua conta de parceiro OEM.
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <div className="pt-2 border-t">
                      <p className="text-xs text-muted-foreground font-medium mb-3 flex items-center gap-1.5">
                        <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Dados do grupo econômico / empresa (client_id e token de acesso):
                      </p>

                      <div className="grid gap-4 sm:grid-cols-2">
                        <FormField
                          control={form.control}
                          name="clientId"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>
                                Client ID{' '}
                                <span aria-hidden="true" className="text-destructive">
                                  *
                                </span>
                              </FormLabel>
                              <FormControl>
                                <Input
                                  placeholder="ex: 20049"
                                  inputMode="numeric"
                                  autoComplete="off"
                                  {...field}
                                />
                              </FormControl>
                              <FormDescription>
                                Código da empresa (<code>cod_empresa</code>) informado pela
                                TabletCloud.
                              </FormDescription>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        <FormField
                          control={form.control}
                          name="token"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>
                                Token / Senha de Acesso{' '}
                                <span aria-hidden="true" className="text-destructive">
                                  *
                                </span>
                              </FormLabel>
                              <FormControl>
                                <div className="relative">
                                  <Input
                                    type={tokenVisivel ? 'text' : 'password'}
                                    placeholder="ex: JSUM-0000-0000-0000"
                                    autoComplete="off"
                                    className="pr-10"
                                    {...field}
                                  />
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    className="absolute right-0 top-0 h-10 w-10 text-muted-foreground"
                                    aria-label={tokenVisivel ? 'Ocultar token' : 'Exibir token'}
                                    onClick={() => setTokenVisivel(!tokenVisivel)}
                                  >
                                    {tokenVisivel ? (
                                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                                    ) : (
                                      <Eye className="h-4 w-4" aria-hidden="true" />
                                    )}
                                  </Button>
                                </div>
                              </FormControl>
                              <FormDescription>
                                Enviado como <code>client_secret</code> na geração do token.
                              </FormDescription>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </div>
                    </div>

                    {statusConexao.tipo && (
                      <Alert
                        variant={statusConexao.tipo === 'sucesso' ? 'default' : 'destructive'}
                        className={
                          statusConexao.tipo === 'sucesso'
                            ? 'border-emerald-500 bg-emerald-50 text-emerald-950 dark:bg-emerald-950/20 dark:text-emerald-200'
                            : ''
                        }
                      >
                        {statusConexao.tipo === 'sucesso' ? (
                          <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                        ) : (
                          <AlertCircle className="h-4 w-4" />
                        )}
                        <AlertTitle>
                          {statusConexao.tipo === 'sucesso' ? 'Conexão OK' : 'Aviso de Conexão'}
                        </AlertTitle>
                        <AlertDescription>{statusConexao.mensagem}</AlertDescription>
                      </Alert>
                    )}

                    <div className="flex flex-col sm:flex-row gap-3 pt-2">
                      <Button type="submit" disabled={salvando} className="flex-1">
                        {salvando ? 'Salvando credenciais...' : 'Salvar Configurações'}
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        disabled={testando || salvando}
                        onClick={handleTestarConexao}
                        className="flex items-center gap-2"
                      >
                        <ShieldCheck className="h-4 w-4 text-primary" aria-hidden="true" />
                        {testando ? 'Testando API...' : 'Testar Conexão com a API'}
                      </Button>
                    </div>
                  </form>
                </Form>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <HelpCircle className="h-4 w-4 text-primary" aria-hidden="true" />
                Onde obter o acesso?
              </CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground space-y-3">
              <p>
                Os dados de acesso estão disponíveis no portal oficial de parceiros OEM da
                TabletCloud:
              </p>
              <a
                href="https://oem.tabletcloud.com.br"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-primary hover:underline font-medium break-all"
              >
                https://oem.tabletcloud.com.br
                <span className="sr-only">(abre em nova aba)</span>
              </a>
              <p>
                As credenciais informadas aqui são persistidas de forma segura no banco de dados
                interno da aplicação e reutilizadas em cada download de relatório.
              </p>
            </CardContent>
          </Card>

          <Card className="bg-muted/40 border-dashed">
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-amber-500" aria-hidden="true" />
                Como funciona o download
              </CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground space-y-2">
              <p>
                1. O painel solicita um Token de 6 horas à API da TabletCloud via backend seguro,
                enviando login, senha, <code>client_id</code> e o token/senha de acesso como{' '}
                <code>client_secret</code>.
              </p>
              <p>
                2. Em seguida, busca o relatório de licenciamento do mês no endpoint{' '}
                <code>licenciamento/relatorioMensal</code> com o Bearer Token retornado.
              </p>
              <p>3. O total geral faturado é armazenado para compor o cálculo das comissões.</p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
