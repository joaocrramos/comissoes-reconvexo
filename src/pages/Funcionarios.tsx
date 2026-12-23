import { useState, useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toast } from 'sonner'
import {
  Users,
  UserPlus,
  Pencil,
  Trash2,
  Check,
  Percent,
  Search,
  AlertCircle,
  HelpCircle,
  Layers,
  X,
  RefreshCw,
  Plus,
} from 'lucide-react'

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import {
  Funcionario,
  listarFuncionarios,
  criarFuncionario,
  atualizarFuncionario,
  excluirFuncionario,
} from '@/services/funcionarios'
import { listarGruposTabletCloud, GrupoTabletCloud } from '@/services/grupos'
import { ComissaoGrupo } from '@/services/funcionarios'
import { formatarPorcentagem } from '@/lib/formatters'

const funcionarioSchema = z.object({
  nome: z.string().min(2, 'O nome deve ter pelo menos 2 caracteres'),
  porcentagem_comissao: z
    .number()
    .min(0, 'A porcentagem não pode ser negativa')
    .max(100, 'A porcentagem máxima permitida é 100%'),
})

type FuncionarioFormValues = z.infer<typeof funcionarioSchema>

/** Uma linha do formulário "Comissão por grupo de produto" */
interface LinhaComissaoGrupo {
  grupo: string
  porcentagem: string // como texto, para o input aceitar "2," durante a digitação
}

const SOMENTE_NUMERO = /[^0-9.,]/g

export default function FuncionariosPage() {
  const [funcionarios, setFuncionarios] = useState<Funcionario[]>([])
  const [carregando, setCarregando] = useState(true)
  const [filtro, setFiltro] = useState('')

  // Modal de Adição/Edição
  const [dialogAberto, setDialogAberto] = useState(false)
  const [funcionarioEditando, setFuncionarioEditando] = useState<Funcionario | null>(null)
  const [salvando, setSalvando] = useState(false)

  // Modal de Exclusão
  const [dialogExcluirAberto, setDialogExcluirAberto] = useState(false)
  const [funcionarioParaExcluir, setFuncionarioParaExcluir] = useState<Funcionario | null>(null)
  const [excluindo, setExcluindo] = useState(false)

  // Comissão por grupo de produto
  const [linhasGrupo, setLinhasGrupo] = useState<LinhaComissaoGrupo[]>([])
  const [gruposDisponiveis, setGruposDisponiveis] = useState<GrupoTabletCloud[]>([])
  const [gruposCarregados, setGruposCarregados] = useState(false)
  const [carregandoGrupos, setCarregandoGrupos] = useState(false)
  const [erroGrupos, setErroGrupos] = useState('')

  /**
   * Carrega a lista de grupos da API da TabletCloud SOB DEMANDA (clique do
   * usuário). Nunca roda automaticamente, nem em cron, nem ao abrir a página.
   */
  async function carregarGrupos() {
    if (carregandoGrupos) return
    try {
      setCarregandoGrupos(true)
      setErroGrupos('')
      const grupos = await listarGruposTabletCloud()
      setGruposDisponiveis(grupos)
      setGruposCarregados(true)
      if (grupos.length === 0) {
        setErroGrupos(
          'A API da TabletCloud não devolveu nenhum grupo de produto. O cadastro continua funcionando só com a porcentagem geral.',
        )
      }
    } catch (err) {
      console.error('Erro ao carregar grupos da TabletCloud:', err)
      setErroGrupos(
        'Não foi possível carregar os grupos de produto da API da TabletCloud. O cadastro continua funcionando só com a porcentagem geral — verifique as credenciais em Configurações OEM e tente novamente.',
      )
    } finally {
      setCarregandoGrupos(false)
    }
  }

  const form = useForm<FuncionarioFormValues>({
    resolver: zodResolver(funcionarioSchema),
    defaultValues: {
      nome: '',
      porcentagem_comissao: 2.0,
    },
  })

  useEffect(() => {
    document.title = 'Funcionários | Painel de Comissões'
    carregarLista()
  }, [])

  async function carregarLista() {
    try {
      setCarregando(true)
      const lista = await listarFuncionarios()
      setFuncionarios(lista)
    } catch (err) {
      console.error('Erro ao carregar funcionários:', err)
      toast.error('Não foi possível carregar a lista de funcionários.')
    } finally {
      setCarregando(false)
    }
  }

  function handleNovoFuncionario() {
    setFuncionarioEditando(null)
    form.reset({
      nome: '',
      porcentagem_comissao: 2.0,
    })
    setLinhasGrupo([])
    setDialogAberto(true)
  }

  function handleEditar(func: Funcionario) {
    setFuncionarioEditando(func)
    form.reset({
      nome: func.nome,
      porcentagem_comissao: func.porcentagem_comissao,
    })
    setLinhasGrupo(
      (func.comissoes_grupo || []).map((c) => ({
        grupo: c.grupo,
        porcentagem: String(c.porcentagem),
      })),
    )
    setDialogAberto(true)
  }

  function handleConfirmarExcluir(func: Funcionario) {
    setFuncionarioParaExcluir(func)
    setDialogExcluirAberto(true)
  }

  /** Parse tolerante de "2,5" / "2.5" -> 2.5 (inválido/negativo vira null) */
  function converterPorcentagem(valor: string): number | null {
    const limpo = valor.replace(SOMENTE_NUMERO, '').replace(',', '.')
    if (!limpo) return null
    const num = Number(limpo)
    if (!Number.isFinite(num) || num < 0 || num > 100) return null
    return num
  }

  /** Comissões por grupo preenchidas no formulário, prontas para gravar */
  function montarComissoesGrupo(): ComissaoGrupo[] {
    return linhasGrupo
      .filter((l) => l.grupo)
      .map((l) => ({ grupo: l.grupo, porcentagem: converterPorcentagem(l.porcentagem) ?? 0 }))
      .filter((c) => c.porcentagem > 0)
  }

  async function onSubmit(values: FuncionarioFormValues) {
    try {
      setSalvando(true)
      const comissoesGrupo = montarComissoesGrupo()
      if (funcionarioEditando) {
        await atualizarFuncionario(funcionarioEditando.id, {
          nome: values.nome,
          porcentagem_comissao: values.porcentagem_comissao,
          comissoes_grupo: comissoesGrupo,
        })
        toast.success(`Funcionário "${values.nome}" atualizado!`)
      } else {
        await criarFuncionario({
          nome: values.nome,
          porcentagem_comissao: values.porcentagem_comissao,
          comissoes_grupo: comissoesGrupo,
          ativo: true,
        })
        toast.success(`Funcionário "${values.nome}" cadastrado com sucesso!`)
      }
      setDialogAberto(false)
      await carregarLista()
    } catch (err) {
      console.error('Erro ao salvar funcionário:', err)
      toast.error('Erro ao salvar funcionário no banco de dados.')
    } finally {
      setSalvando(false)
    }
  }

  function adicionarLinhaGrupo() {
    if (gruposDisponiveis.length === 0) return
    const usados = new Set(linhasGrupo.map((l) => l.grupo))
    const livre = gruposDisponiveis.find((g) => !usados.has(g.nome))
    if (!livre) {
      toast.info('Todos os grupos já foram adicionados à lista.')
      return
    }
    setLinhasGrupo([...linhasGrupo, { grupo: livre.nome, porcentagem: '' }])
  }

  function atualizarLinhaGrupo(indice: number, patch: Partial<LinhaComissaoGrupo>) {
    setLinhasGrupo(linhasGrupo.map((l, i) => (i === indice ? { ...l, ...patch } : l)))
  }

  function removerLinhaGrupo(indice: number) {
    setLinhasGrupo(linhasGrupo.filter((_, i) => i !== indice))
  }

  async function executarExclusao() {
    if (!funcionarioParaExcluir) return
    try {
      setExcluindo(true)
      await excluirFuncionario(funcionarioParaExcluir.id)
      toast.success(`Funcionário "${funcionarioParaExcluir.nome}" removido.`)
      setDialogExcluirAberto(false)
      setFuncionarioParaExcluir(null)
      await carregarLista()
    } catch (err) {
      console.error('Erro ao excluir funcionário:', err)
      toast.error('Erro ao excluir funcionário.')
    } finally {
      setExcluindo(false)
    }
  }

  async function handleToggleAtivo(func: Funcionario) {
    try {
      const novoStatus = !func.ativo
      await atualizarFuncionario(func.id, { ativo: novoStatus })
      setFuncionarios((prev) =>
        prev.map((item) => (item.id === func.id ? { ...item, ativo: novoStatus } : item)),
      )
      toast.success(
        `Funcionário "${func.nome}" agora está ${novoStatus ? 'ativo' : 'inativo'} para comissões.`,
      )
    } catch (err) {
      console.error('Erro ao alterar status:', err)
      toast.error('Não foi possível alterar o status do funcionário.')
    }
  }

  const funcionariosFiltrados = funcionarios.filter((f) =>
    f.nome.toLowerCase().includes(filtro.toLowerCase()),
  )

  const mediaComissoes =
    funcionarios.length > 0
      ? funcionarios.reduce((acc, cur) => acc + cur.porcentagem_comissao, 0) / funcionarios.length
      : 0

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight flex items-center gap-2">
            <Users className="h-7 w-7 text-primary" aria-hidden="true" />
            Cadastro de Funcionários
          </h1>
          <p className="text-muted-foreground mt-1">
            Cadastre os colaboradores e defina a porcentagem de comissão aplicada sobre a média
            diária nos dias de evento.
          </p>
        </div>
        <Button onClick={handleNovoFuncionario} className="flex items-center gap-2 shrink-0">
          <UserPlus className="h-4 w-4" aria-hidden="true" />
          Cadastrar Funcionário
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="bg-card">
          <CardHeader className="pb-2">
            <CardDescription>Total de Colaboradores</CardDescription>
            <CardTitle className="text-2xl font-bold">{funcionarios.length}</CardTitle>
          </CardHeader>
        </Card>
        <Card className="bg-card">
          <CardHeader className="pb-2">
            <CardDescription>Ativos para Comissão</CardDescription>
            <CardTitle className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">
              {funcionarios.filter((f) => f.ativo).length}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card className="bg-card">
          <CardHeader className="pb-2">
            <CardDescription>Média da Porcentagem</CardDescription>
            <CardTitle className="text-2xl font-bold text-primary">
              {formatarPorcentagem(mediaComissoes)}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <CardTitle className="text-lg">Equipe Cadastrada</CardTitle>
              <CardDescription>
                Lista de funcionários com a porcentagem que incidirá sobre os dias de evento.
              </CardDescription>
            </div>
            <div className="relative w-full sm:w-64">
              <Search
                className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                type="search"
                placeholder="Buscar por nome..."
                value={filtro}
                onChange={(e) => setFiltro(e.target.value)}
                className="pl-8"
              />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {carregando ? (
            <div className="py-12 text-center text-muted-foreground">
              Carregando funcionários...
            </div>
          ) : funcionariosFiltrados.length === 0 ? (
            <div className="py-12 text-center space-y-3">
              <AlertCircle className="h-10 w-10 text-muted-foreground mx-auto" aria-hidden="true" />
              <p className="text-muted-foreground font-medium">
                {filtro
                  ? 'Nenhum funcionário encontrado para o termo buscado.'
                  : 'Nenhum funcionário cadastrado ainda.'}
              </p>
              {!filtro && (
                <Button variant="outline" onClick={handleNovoFuncionario}>
                  Cadastrar primeiro funcionário
                </Button>
              )}
            </div>
          ) : (
            <div className="rounded-md border overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead scope="col">Nome do Funcionário</TableHead>
                    <TableHead scope="col" className="text-right">
                      Comissão em Dias de Evento
                    </TableHead>
                    <TableHead scope="col" className="text-center">
                      Status
                    </TableHead>
                    <TableHead scope="col" className="text-right">
                      Ações
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {funcionariosFiltrados.map((func) => (
                    <TableRow key={func.id}>
                      <TableCell className="font-medium text-foreground">
                        <div>{func.nome}</div>
                        {(func.comissoes_grupo || []).length > 0 && (
                          <div className="mt-1 flex flex-wrap items-center gap-1">
                            <Layers className="h-3 w-3 text-muted-foreground" aria-hidden="true" />
                            {func.comissoes_grupo!.map((c) => (
                              <Badge
                                key={c.grupo}
                                variant="outline"
                                className="font-mono text-[11px] px-1.5 py-0"
                              >
                                {c.grupo}: {c.porcentagem}%
                              </Badge>
                            ))}
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="text-right font-semibold text-primary">
                        <Badge variant="secondary" className="font-mono text-sm px-2.5 py-0.5">
                          {func.porcentagem_comissao}%
                        </Badge>
                      </TableCell>
                      <TableCell className="text-center">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => handleToggleAtivo(func)}
                          className="text-xs h-7 gap-1"
                          title="Clique para alternar o status"
                        >
                          {func.ativo ? (
                            <Badge className="bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 hover:bg-emerald-200">
                              <Check className="h-3 w-3 mr-1" /> Ativo
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="text-muted-foreground">
                              Inativo
                            </Badge>
                          )}
                        </Button>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label={`Editar ${func.nome}`}
                            onClick={() => handleEditar(func)}
                          >
                            <Pencil className="h-4 w-4" aria-hidden="true" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="text-destructive hover:text-destructive hover:bg-destructive/10"
                            aria-label={`Remover ${func.nome}`}
                            onClick={() => handleConfirmarExcluir(func)}
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Dica da Regra */}
      <Card className="bg-muted/40">
        <CardHeader className="py-4">
          <CardTitle className="text-sm flex items-center gap-2">
            <HelpCircle className="h-4 w-4 text-primary" aria-hidden="true" />
            Como essa porcentagem é calculada no relatório?
          </CardTitle>
          <CardDescription className="text-xs">
            Para cada dia marcado como evento no mês, o funcionário recebe a porcentagem cadastrada
            aqui aplicada sobre a média diária de faturamento do mês (faturamento total ÷ dias do
            mês). Exemplo: com média diária de R$ 10.000 e comissão de 2%, cada dia de evento gera
            R$ 200 de comissão para o colaborador.
          </CardDescription>
        </CardHeader>
      </Card>

      {/* Modal Adicionar/Editar Funcionário */}
      <Dialog open={dialogAberto} onOpenChange={setDialogAberto}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {funcionarioEditando ? 'Editar Funcionário' : 'Cadastrar Funcionário'}
            </DialogTitle>
            <DialogDescription>
              Preencha o nome do colaborador e a porcentagem de comissão aplicada nos dias de
              evento.
            </DialogDescription>
          </DialogHeader>

          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
              <FormField
                control={form.control}
                name="nome"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      Nome do Funcionário{' '}
                      <span aria-hidden="true" className="text-destructive">
                        *
                      </span>
                    </FormLabel>
                    <FormControl>
                      <Input
                        placeholder="ex: João da Silva"
                        autoComplete="off"
                        required
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="porcentagem_comissao"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      Porcentagem de Comissão (%){' '}
                      <span aria-hidden="true" className="text-destructive">
                        *
                      </span>
                    </FormLabel>
                    <FormControl>
                      <div className="relative">
                        <Input
                          type="number"
                          step="0.1"
                          min="0"
                          max="100"
                          placeholder="2.5"
                          className="pr-9"
                          required
                          value={field.value ?? ''}
                          onChange={(e) => field.onChange(e.target.valueAsNumber || 0)}
                        />
                        <Percent
                          className="absolute right-3 top-2.5 h-4 w-4 text-muted-foreground pointer-events-none"
                          aria-hidden="true"
                        />
                      </div>
                    </FormControl>
                    <FormDescription>
                      Porcentagem que será aplicada sobre a média diária nos dias em que houver
                      evento.
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Comissão por grupo de produto */}
              <div className="rounded-md border p-3 space-y-3 bg-muted/30">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-medium">
                    <Layers className="h-4 w-4 text-primary" aria-hidden="true" />
                    Comissão por grupo de produto
                  </div>
                  {!gruposCarregados && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="gap-1.5"
                      onClick={carregarGrupos}
                      disabled={carregandoGrupos}
                    >
                      <RefreshCw
                        className={`h-3.5 w-3.5 ${carregandoGrupos ? 'animate-spin' : ''}`}
                        aria-hidden="true"
                      />
                      {carregandoGrupos ? 'Carregando...' : 'Carregar grupos'}
                    </Button>
                  )}
                </div>
                <p className="text-xs text-muted-foreground">
                  Opcional: percentual de comissão específico para grupos de produto, buscados da
                  API da TabletCloud só quando você pede (nunca automático). Funcionário sem grupos
                  cadastrados continua valendo só a porcentagem geral.
                </p>

                {erroGrupos && (
                  <p className="text-xs text-amber-700 dark:text-amber-400 flex items-start gap-1.5">
                    <AlertCircle className="h-3.5 w-3.5 mt-0.5 shrink-0" aria-hidden="true" />
                    {erroGrupos}
                  </p>
                )}

                {gruposCarregados && (
                  <div className="space-y-2">
                    {linhasGrupo.map((linha, indice) => (
                      <div key={indice} className="flex items-center gap-2">
                        <label className="sr-only" htmlFor={`grupo-${indice}`}>
                          Grupo de produto
                        </label>
                        <select
                          id={`grupo-${indice}`}
                          className="flex h-9 w-full rounded-md border border-input bg-background px-2 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                          value={linha.grupo}
                          onChange={(e) => atualizarLinhaGrupo(indice, { grupo: e.target.value })}
                        >
                          <option value="">Selecione o grupo...</option>
                          {gruposDisponiveis
                            .filter(
                              (g) =>
                                g.nome === linha.grupo ||
                                !linhasGrupo.some((l, i) => i !== indice && l.grupo === g.nome),
                            )
                            .map((g) => (
                              <option key={g.nome} value={g.nome}>
                                {g.nome}
                              </option>
                            ))}
                        </select>
                        <div className="relative w-28 shrink-0">
                          <label className="sr-only" htmlFor={`porcentagem-${indice}`}>
                            Porcentagem do grupo
                          </label>
                          <Input
                            id={`porcentagem-${indice}`}
                            type="number"
                            inputMode="decimal"
                            step="0.1"
                            min="0"
                            max="100"
                            placeholder="%"
                            className="pr-7"
                            value={linha.porcentagem}
                            onChange={(e) =>
                              atualizarLinhaGrupo(indice, { porcentagem: e.target.value })
                            }
                          />
                          <Percent
                            className="absolute right-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground pointer-events-none"
                            aria-hidden="true"
                          />
                        </div>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="text-destructive hover:text-destructive hover:bg-destructive/10 shrink-0"
                          aria-label={`Remover grupo ${linha.grupo || 'selecionado'}`}
                          onClick={() => removerLinhaGrupo(indice)}
                        >
                          <X className="h-4 w-4" aria-hidden="true" />
                        </Button>
                      </div>
                    ))}
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="gap-1.5"
                      onClick={adicionarLinhaGrupo}
                      disabled={gruposDisponiveis.length === 0}
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      Adicionar grupo
                    </Button>
                  </div>
                )}
              </div>

              <DialogFooter className="pt-4">
                <Button type="button" variant="outline" onClick={() => setDialogAberto(false)}>
                  Cancelar
                </Button>
                <Button type="submit" disabled={salvando}>
                  {salvando
                    ? 'Salvando...'
                    : funcionarioEditando
                      ? 'Salvar Alterações'
                      : 'Cadastrar'}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      {/* Modal de Exclusão */}
      <AlertDialog open={dialogExcluirAberto} onOpenChange={setDialogExcluirAberto}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remover Funcionário?</AlertDialogTitle>
            <AlertDialogDescription>
              Tem certeza que deseja remover <strong>{funcionarioParaExcluir?.nome}</strong> do
              cadastro? Ele não constará mais nos novos relatórios de comissão gerados.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={excluindo}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={executarExclusao}
              disabled={excluindo}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {excluindo ? 'Removendo...' : 'Remover'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
