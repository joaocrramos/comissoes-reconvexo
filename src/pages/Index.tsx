import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import {
  DownloadCloud,
  CalendarCheck,
  Users,
  FileText,
  KeyRound,
  DollarSign,
  TrendingUp,
  AlertCircle,
  Sparkles,
  ArrowRight,
  CheckCircle2,
  Calendar,
  Building,
} from 'lucide-react'

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import {
  FaturamentoMensal,
  obterFaturamentoMes,
  baixarFaturamentoTabletCloud,
  salvarFaturamentoManual,
} from '@/services/faturamentos'
import { getConfiguracoes } from '@/services/configuracoes'
import { obterEventosMes, EventosMes } from '@/services/eventos'
import { listarFuncionarios, Funcionario } from '@/services/funcionarios'
import { obterRelatorioComissao, RelatorioComissao, getDiasNoMes } from '@/services/relatorios'
import { getNomeMes, formatarMoeda } from '@/lib/formatters'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

/** Mês anterior ao atual: default do período de download (o mês corrente pode ainda não ter relatório). */
function getMesAnterior(): { mes: number; ano: number } {
  const agora = new Date()
  const anterior = new Date(agora.getFullYear(), agora.getMonth() - 1, 1)
  return { mes: anterior.getMonth() + 1, ano: anterior.getFullYear() }
}

/** Converte o valor de input type="month" (YYYY-MM) em mês/ano. */
function lerPeriodoInput(valor: string): { mes: number; ano: number } | null {
  const m = /^(\d{4})-(\d{2})$/.exec(valor)
  if (!m) return null
  const mes = Number(m[2])
  if (mes < 1 || mes > 12) return null
  return { mes, ano: Number(m[1]) }
}

export default function IndexPage() {
  const navigate = useNavigate()
  const [periodo, setPeriodo] = useState<{ mes: number; ano: number }>(getMesAnterior)
  const { mes, ano } = periodo
  const diasNoMes = getDiasNoMes(mes, ano)

  const [carregando, setCarregando] = useState(true)
  const [baixando, setBaixando] = useState(false)

  // Dados da tela
  const [faturamento, setFaturamento] = useState<FaturamentoMensal | null>(null)
  const [eventos, setEventos] = useState<EventosMes | null>(null)
  const [funcionarios, setFuncionarios] = useState<Funcionario[]>([])
  const [relatorio, setRelatorio] = useState<RelatorioComissao | null>(null)
  const [temCredenciais, setTemCredenciais] = useState(false)

  // Modal para faturamento manual caso a API não tenha credenciais ainda
  const [modalManualAberto, setModalManualAberto] = useState(false)
  const [valorManual, setValorManual] = useState('')
  const [salvandoManual, setSalvandoManual] = useState(false)

  useEffect(() => {
    document.title = 'Painel de Comissões TabletCloud'
    carregarDadosIniciais()
  }, [mes, ano])

  async function carregarDadosIniciais() {
    try {
      setCarregando(true)
      const [creds, fat, evt, funcs, rel] = await Promise.all([
        getConfiguracoes(),
        obterFaturamentoMes(mes, ano),
        obterEventosMes(mes, ano),
        listarFuncionarios(),
        obterRelatorioComissao(mes, ano),
      ])

      setTemCredenciais(Boolean(creds.username && creds.password))
      setFaturamento(fat)
      setEventos(evt)
      setFuncionarios(funcs)
      setRelatorio(rel)
    } catch (err) {
      console.error('Erro ao carregar dados do painel:', err)
      toast.error('Não foi possível carregar os dados do painel.')
    } finally {
      setCarregando(false)
    }
  }

  async function handleBaixarRelatorio() {
    try {
      setBaixando(true)

      // Se não tiver credenciais, avisa o usuário
      if (!temCredenciais) {
        const creds = await getConfiguracoes()
        if (!creds.username || !creds.password) {
          toast.error('Credenciais da OEM não configuradas. Redirecionando para Configurações...')
          navigate('/configuracoes')
          return
        }
        setTemCredenciais(true)
      }

      toast.info(`Iniciando download do faturamento de ${getNomeMes(mes)}/${ano} na TabletCloud...`)
      const res = await baixarFaturamentoTabletCloud({ mes, ano })

      if (res.ok) {
        toast.success(
          `Relatório de faturamento baixado com sucesso! Valor: ${formatarMoeda(res.valor_total || 0)}`,
        )
        await carregarDadosIniciais()
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Falha ao baixar faturamento da TabletCloud'
      console.error('Erro ao baixar relatório:', err)
      toast.error(msg)
    } finally {
      setBaixando(false)
    }
  }

  async function handleSalvarManual() {
    const limpo = valorManual.replace(/[^\d.,]/g, '').replace(',', '.')
    const num = parseFloat(limpo)
    if (isNaN(num) || num <= 0) {
      toast.error('Informe um valor numérico válido maior que zero.')
      return
    }

    try {
      setSalvandoManual(true)
      const novoFat = await salvarFaturamentoManual(mes, ano, num)
      setFaturamento(novoFat)
      toast.success(`Faturamento de ${formatarMoeda(num)} registrado com sucesso!`)
      setModalManualAberto(false)
      setValorManual('')
    } catch (err) {
      console.error('Erro ao salvar manual:', err)
      toast.error('Erro ao salvar faturamento manual.')
    } finally {
      setSalvandoManual(false)
    }
  }

  const mediaDiaria = faturamento && diasNoMes > 0 ? faturamento.valor_total / diasNoMes : 0
  const diasComEventoCount = eventos && eventos.houve_eventos ? eventos.dias_evento.length : 0

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Banner / Cabeçalho */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 bg-card p-6 rounded-xl border shadow-sm">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="text-primary border-primary/30 font-mono text-xs">
              Competência: {getNomeMes(mes)} / {ano}
            </Badge>
            <Badge variant="secondary" className="text-xs">
              Uso Interno
            </Badge>
          </div>
          <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight">
            Painel de Comissões TabletCloud
          </h1>
          <p className="text-muted-foreground text-sm max-w-2xl">
            Baixe o relatório mensal de faturamento da API TabletCloud, confirme os dias de evento
            do mês e apure a comissão dos colaboradores.
          </p>
        </div>

        <div className="flex flex-col items-stretch gap-2.5 shrink-0 md:items-end">
          <div className="space-y-1.5">
            <Label htmlFor="input-periodo-download" className="text-xs text-muted-foreground">
              Período do faturamento (mês/ano)
            </Label>
            <Input
              id="input-periodo-download"
              type="month"
              value={`${ano}-${String(mes).padStart(2, '0')}`}
              onChange={(e) => {
                const novo = lerPeriodoInput(e.target.value)
                if (novo) setPeriodo(novo)
              }}
              disabled={baixando}
              className="w-full sm:w-48 bg-background"
            />
          </div>
          <Button
            size="lg"
            onClick={handleBaixarRelatorio}
            disabled={baixando || carregando}
            className="flex items-center justify-center gap-2 shadow font-semibold"
          >
            <DownloadCloud
              className={`h-5 w-5 ${baixando ? 'animate-bounce' : ''}`}
              aria-hidden="true"
            />
            {baixando ? 'Baixando da TabletCloud...' : 'Baixar Relatório TabletCloud'}
          </Button>
        </div>
      </div>

      {/* Aviso de Credenciais */}
      {!temCredenciais && !carregando && (
        <Alert className="border-amber-500/50 bg-amber-50/50 dark:bg-amber-950/20 text-amber-950 dark:text-amber-200">
          <KeyRound className="h-4 w-4 text-amber-600 dark:text-amber-400" />
          <AlertTitle className="font-semibold">Credenciais OEM não informadas</AlertTitle>
          <AlertDescription className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mt-1">
            <span>
              Para baixar relatórios automaticamente da API da TabletCloud, informe seu login e
              senha OEM na tela de Configurações.
            </span>
            <div className="flex items-center gap-2 shrink-0">
              <Button size="sm" variant="outline" asChild className="bg-background">
                <Link to="/configuracoes">Configurar OEM</Link>
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setModalManualAberto(true)}
                className="text-xs text-muted-foreground hover:text-foreground"
              >
                Informar valor manual
              </Button>
            </div>
          </AlertDescription>
        </Alert>
      )}

      {/* Cards de Métricas do Mês Atual */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* Card 1: Faturamento */}
        <Card className={faturamento ? 'border-primary/20 bg-primary/5' : ''}>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center justify-between text-xs">
              <span>Faturamento TabletCloud</span>
              <DollarSign className="h-4 w-4 text-primary" aria-hidden="true" />
            </CardDescription>
            <CardTitle className="text-2xl font-bold">
              {faturamento ? formatarMoeda(faturamento.valor_total) : 'R$ 0,00'}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground pt-0 space-y-1">
            {faturamento ? (
              <p className="text-emerald-600 dark:text-emerald-400 font-medium flex items-center gap-1">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Baixado em {new Date(faturamento.baixado_em).toLocaleDateString('pt-BR')}
              </p>
            ) : (
              <div className="flex items-center justify-between">
                <span>Não baixado</span>
                <button
                  type="button"
                  onClick={() => setModalManualAberto(true)}
                  className="text-primary hover:underline"
                >
                  digitar valor
                </button>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Card 2: Média Diária */}
        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center justify-between text-xs">
              <span>Média Diária ({diasNoMes} dias)</span>
              <TrendingUp className="h-4 w-4 text-blue-600" aria-hidden="true" />
            </CardDescription>
            <CardTitle className="text-2xl font-bold text-blue-600 dark:text-blue-400">
              {formatarMoeda(mediaDiaria)}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground pt-0">
            Faturamento total ÷ dias do mês
          </CardContent>
        </Card>

        {/* Card 3: Eventos */}
        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center justify-between text-xs">
              <span>Dias de Evento</span>
              <Calendar className="h-4 w-4 text-amber-600" aria-hidden="true" />
            </CardDescription>
            <CardTitle className="text-2xl font-bold text-amber-600 dark:text-amber-400">
              {eventos ? `${diasComEventoCount} dia(s)` : 'Pendente'}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground pt-0 flex items-center justify-between">
            <span>
              {eventos
                ? eventos.houve_eventos
                  ? `${diasComEventoCount} comissionado(s)`
                  : 'Sem eventos no mês'
                : 'Não configurado'}
            </span>
            <Link to="/eventos" className="text-primary hover:underline font-medium">
              alterar
            </Link>
          </CardContent>
        </Card>

        {/* Card 4: Comissões */}
        <Card
          className={
            relatorio
              ? 'border-emerald-200 dark:border-emerald-800 bg-emerald-50/40 dark:bg-emerald-950/20'
              : ''
          }
        >
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center justify-between text-xs">
              <span>Comissões do Mês</span>
              <Sparkles className="h-4 w-4 text-emerald-600" aria-hidden="true" />
            </CardDescription>
            <CardTitle className="text-2xl font-bold text-emerald-700 dark:text-emerald-400">
              {relatorio ? formatarMoeda(relatorio.total_comissoes) : 'R$ 0,00'}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground pt-0 flex items-center justify-between">
            <span>{funcionarios.filter((f) => f.ativo).length} funcionário(s)</span>
            <Link
              to="/relatorio"
              className="text-emerald-700 dark:text-emerald-400 hover:underline font-medium"
            >
              ver extrato
            </Link>
          </CardContent>
        </Card>
      </div>

      {/* Fluxo / Passo a Passo do Mês */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Fluxo de Geração das Comissões</CardTitle>
          <CardDescription>
            Siga os 4 passos para emitir as comissões do mês de {getNomeMes(mes)} de {ano}.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-4">
            {/* Passo 1 */}
            <div className="p-4 rounded-xl border bg-muted/20 space-y-3 relative">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Passo 1
                </span>
                {temCredenciais ? (
                  <Badge
                    variant="outline"
                    className="text-emerald-600 border-emerald-500/40 bg-emerald-50 dark:bg-emerald-950/40 text-[10px]"
                  >
                    Configurado
                  </Badge>
                ) : (
                  <Badge variant="outline" className="text-amber-600 text-[10px]">
                    Pendente
                  </Badge>
                )}
              </div>
              <div className="space-y-1">
                <h2 className="font-semibold text-sm flex items-center gap-1.5">
                  <KeyRound className="h-4 w-4 text-primary" aria-hidden="true" />
                  Configurações OEM
                </h2>
                <p className="text-xs text-muted-foreground">
                  Informe login e senha da OEM TabletCloud para autorizar a API.
                </p>
              </div>
              <Button variant="outline" size="sm" asChild className="w-full text-xs">
                <Link to="/configuracoes">Acessar Configurações</Link>
              </Button>
            </div>

            {/* Passo 2 */}
            <div className="p-4 rounded-xl border bg-muted/20 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Passo 2
                </span>
                {funcionarios.length > 0 ? (
                  <Badge
                    variant="outline"
                    className="text-emerald-600 border-emerald-500/40 bg-emerald-50 dark:bg-emerald-950/40 text-[10px]"
                  >
                    {funcionarios.length} Cadastrado(s)
                  </Badge>
                ) : (
                  <Badge variant="outline" className="text-amber-600 text-[10px]">
                    Vazio
                  </Badge>
                )}
              </div>
              <div className="space-y-1">
                <h2 className="font-semibold text-sm flex items-center gap-1.5">
                  <Users className="h-4 w-4 text-primary" aria-hidden="true" />
                  Funcionários
                </h2>
                <p className="text-xs text-muted-foreground">
                  Defina os nomes e as porcentagens de comissão em dias de evento.
                </p>
              </div>
              <Button variant="outline" size="sm" asChild className="w-full text-xs">
                <Link to="/funcionarios">Gerenciar Equipe</Link>
              </Button>
            </div>

            {/* Passo 3 */}
            <div className="p-4 rounded-xl border bg-muted/20 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Passo 3
                </span>
                {eventos ? (
                  <Badge
                    variant="outline"
                    className="text-emerald-600 border-emerald-500/40 bg-emerald-50 dark:bg-emerald-950/40 text-[10px]"
                  >
                    Confirmado
                  </Badge>
                ) : (
                  <Badge variant="outline" className="text-amber-600 text-[10px]">
                    Pendente
                  </Badge>
                )}
              </div>
              <div className="space-y-1">
                <h2 className="font-semibold text-sm flex items-center gap-1.5">
                  <CalendarCheck className="h-4 w-4 text-primary" aria-hidden="true" />
                  Eventos do Mês
                </h2>
                <p className="text-xs text-muted-foreground">
                  Marque se houve eventos no mês e selecione quais dias ocorreram.
                </p>
              </div>
              <Button variant="outline" size="sm" asChild className="w-full text-xs">
                <Link to="/eventos">Marcar Eventos</Link>
              </Button>
            </div>

            {/* Passo 4 */}
            <div className="p-4 rounded-xl border bg-muted/20 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Passo 4
                </span>
                {relatorio ? (
                  <Badge
                    variant="outline"
                    className="text-emerald-600 border-emerald-500/40 bg-emerald-50 dark:bg-emerald-950/40 text-[10px]"
                  >
                    Emitido
                  </Badge>
                ) : (
                  <Badge variant="outline" className="text-amber-600 text-[10px]">
                    A Gerar
                  </Badge>
                )}
              </div>
              <div className="space-y-1">
                <h2 className="font-semibold text-sm flex items-center gap-1.5">
                  <FileText className="h-4 w-4 text-primary" aria-hidden="true" />
                  Relatório Final
                </h2>
                <p className="text-xs text-muted-foreground">
                  Consulte os valores apurados de cada colaborador e total a pagar.
                </p>
              </div>
              <Button
                variant={relatorio ? 'default' : 'outline'}
                size="sm"
                asChild
                className="w-full text-xs gap-1"
              >
                <Link to="/relatorio">
                  Ver Relatório <ArrowRight className="h-3 w-3" aria-hidden="true" />
                </Link>
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Detalhes do Faturamento Baixado */}
      {faturamento && (
        <Card>
          <CardHeader>
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <CardTitle className="text-base flex items-center gap-2">
                  <Building className="h-4 w-4 text-primary" aria-hidden="true" />
                  Demonstrativo da API TabletCloud
                </CardTitle>
                <CardDescription>
                  Faturamento de {getNomeMes(mes)}/{ano} registrado com sucesso na base interna.
                </CardDescription>
              </div>
              <Badge variant="secondary" className="font-mono text-xs w-fit">
                Fonte: {faturamento.fonte === 'api' ? 'API TabletCloud' : 'Informado Manualmente'}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="grid gap-4 sm:grid-cols-3 p-3 rounded-lg bg-muted/40 border">
              <div>
                <p className="text-xs text-muted-foreground">Valor Total Geral</p>
                <p className="text-lg font-bold text-foreground">
                  {formatarMoeda(faturamento.valor_total)}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Dias no Mês de Competência</p>
                <p className="text-lg font-bold text-foreground">{diasNoMes} dias</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Média Diária Calculada</p>
                <p className="text-lg font-bold text-blue-600 dark:text-blue-400">
                  {formatarMoeda(mediaDiaria)}
                </p>
              </div>
            </div>

            <p className="text-xs text-muted-foreground">
              A comissão por dia de evento de cada colaborador é apurada multiplicando esta média
              diária ({formatarMoeda(mediaDiaria)}) pela porcentagem cadastrada do funcionário e
              pela quantidade de dias de evento marcados.
            </p>
          </CardContent>
        </Card>
      )}

      {/* Modal Faturamento Manual */}
      <Dialog open={modalManualAberto} onOpenChange={setModalManualAberto}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Informar Faturamento Mensal</DialogTitle>
            <DialogDescription>
              Se não quiser baixar via API agora ou quiser testar o cálculo, informe o faturamento
              total do mês manualmente.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <Label htmlFor="input-valor-manual">Valor Total do Faturamento (R$)</Label>
            <Input
              id="input-valor-manual"
              placeholder="ex: 450000.00"
              value={valorManual}
              onChange={(e) => setValorManual(e.target.value)}
              autoComplete="off"
            />
            <p className="text-xs text-muted-foreground">
              Exemplo: <code>250000</code> ou <code>250000,00</code>.
            </p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setModalManualAberto(false)}>
              Cancelar
            </Button>
            <Button onClick={handleSalvarManual} disabled={salvandoManual}>
              {salvandoManual ? 'Salvando...' : 'Salvar Faturamento'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
