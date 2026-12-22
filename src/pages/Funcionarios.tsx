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
import { formatarPorcentagem } from '@/lib/formatters'

const funcionarioSchema = z.object({
  nome: z.string().min(2, 'O nome deve ter pelo menos 2 caracteres'),
  porcentagem_comissao: z
    .number()
    .min(0, 'A porcentagem não pode ser negativa')
    .max(100, 'A porcentagem máxima permitida é 100%'),
})

type FuncionarioFormValues = z.infer<typeof funcionarioSchema>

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
    setDialogAberto(true)
  }

  function handleEditar(func: Funcionario) {
    setFuncionarioEditando(func)
    form.reset({
      nome: func.nome,
      porcentagem_comissao: func.porcentagem_comissao,
    })
    setDialogAberto(true)
  }

  function handleConfirmarExcluir(func: Funcionario) {
    setFuncionarioParaExcluir(func)
    setDialogExcluirAberto(true)
  }

  async function onSubmit(values: FuncionarioFormValues) {
    try {
      setSalvando(true)
      if (funcionarioEditando) {
        await atualizarFuncionario(funcionarioEditando.id, {
          nome: values.nome,
          porcentagem_comissao: values.porcentagem_comissao,
        })
        toast.success(`Funcionário "${values.nome}" atualizado!`)
      } else {
        await criarFuncionario({
          nome: values.nome,
          porcentagem_comissao: values.porcentagem_comissao,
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
                      <TableCell className="font-medium text-foreground">{func.nome}</TableCell>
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
