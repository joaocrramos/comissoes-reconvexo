import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import {
  FileText,
  Calendar,
  DollarSign,
  TrendingUp,
  Users,
  CalendarCheck,
  AlertCircle,
  RefreshCw,
  Printer,
  Sparkles,
  Layers,
} from 'lucide-react'

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import {
  RelatorioComissao,
  obterRelatorioComissao,
  salvarRelatorioComissao,
} from '@/services/relatorios'
import { obterFaturamentoMes } from '@/services/faturamentos'
import { obterEventosMes } from '@/services/eventos'
import { listarFuncionarios } from '@/services/funcionarios'
import { getMesEAnoAtual, getNomeMes, formatarMoeda, formatarPorcentagem } from '@/lib/formatters'

export default function RelatorioComissoesPage() {
  const navigate = useNavigate()
  const { mes, ano } = getMesEAnoAtual()

  const [relatorio, setRelatorio] = useState<RelatorioComissao | null>(null)
  const [carregando, setCarregando] = useState(true)
  const [recalculando, setRecalculando] = useState(false)

  // Status de pré-requisitos para orientar o usuário
  const [temFaturamento, setTemFaturamento] = useState(false)
  const [temEventos, setTemEventos] = useState(false)
  const [temFuncionarios, setTemFuncionarios] = useState(false)

  useEffect(() => {
    document.title = `Relatório de Comissões — ${getNomeMes(mes)}/${ano}`
    carregarDados()
  }, [mes, ano])

  async function carregarDados() {
    try {
      setCarregando(true)
      const [rel, fat, evt, funcs] = await Promise.all([
        obterRelatorioComissao(mes, ano),
        obterFaturamentoMes(mes, ano),
        obterEventosMes(mes, ano),
        listarFuncionarios(),
      ])

      setRelatorio(rel)
      setTemFaturamento(Boolean(fat))
      setTemEventos(Boolean(evt))
      setTemFuncionarios(funcs.length > 0)

      // Se ainda não tem relatório salvo, mas tem faturamento e eventos, gera automaticamente
      if (!rel && fat && evt && funcs.length > 0) {
        const novo = await salvarRelatorioComissao({
          mes,
          ano,
          faturamento_total: fat.valor_total,
          dias_evento: evt.houve_eventos ? evt.dias_evento : [],
          funcionarios: funcs,
        })
        setRelatorio(novo)
      }
    } catch (err) {
      console.error('Erro ao carregar relatório:', err)
      toast.error('Erro ao carregar o relatório de comissões.')
    } finally {
      setCarregando(false)
    }
  }

  async function handleRecalcularRelatorio() {
    try {
      setRecalculando(true)
      const [fat, evt, funcs] = await Promise.all([
        obterFaturamentoMes(mes, ano),
        obterEventosMes(mes, ano),
        listarFuncionarios(),
      ])

      if (!fat) {
        toast.error('Faturamento do mês não encontrado. Baixe o relatório no Painel.')
        return
      }

      if (funcs.length === 0) {
        toast.error('Nenhum funcionário cadastrado.')
        return
      }

      const novo = await salvarRelatorioComissao({
        mes,
        ano,
        faturamento_total: fat.valor_total,
        dias_evento: evt && evt.houve_eventos ? evt.dias_evento : [],
        funcionarios: funcs,
      })

      setRelatorio(novo)
      toast.success('Relatório de comissões recalculado e atualizado!')
    } catch (err) {
      console.error('Erro ao recalcular relatório:', err)
      toast.error('Erro ao recalcular o relatório de comissões.')
    } finally {
      setRecalculando(false)
    }
  }

  function handleImprimir() {
    window.print()
  }

  return (
    <div className="space-y-6 max-w-5xl mx-auto print:p-0 print:space-y-4">
      {/* Cabeçalho */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 print:border-b print:pb-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight flex items-center gap-2">
            <FileText className="h-7 w-7 text-primary print:hidden" aria-hidden="true" />
            Relatório de Comissões — {getNomeMes(mes)} de {ano}
          </h1>
          <p className="text-muted-foreground mt-1 text-sm">
            Demonstrativo detalhado do valor devido a cada colaborador com base nos dias de evento
            confirmados.
          </p>
        </div>

        <div className="flex items-center gap-2 print:hidden shrink-0">
          <Button
            variant="outline"
            size="sm"
            onClick={handleRecalcularRelatorio}
            disabled={recalculando || carregando}
            className="gap-1.5"
          >
            <RefreshCw
              className={`h-4 w-4 ${recalculando ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            Recalcular
          </Button>
          <Button variant="outline" size="sm" onClick={handleImprimir} className="gap-1.5">
            <Printer className="h-4 w-4" aria-hidden="true" />
            Imprimir / Salvar
          </Button>
        </div>
      </div>

      {/* Alertas se faltar pré-requisito */}
      {(!temFaturamento || !temEventos || !temFuncionarios) && !carregando && (
        <Alert className="print:hidden">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Etapas pendentes para emissão completa</AlertTitle>
          <AlertDescription className="space-y-2 mt-1">
            <p className="text-sm">
              Para apurar a comissão com exatidão, verifique os seguintes pré-requisitos:
            </p>
            <ul className="text-xs list-disc list-inside space-y-1 text-muted-foreground">
              <li
                className={
                  temFaturamento ? 'text-emerald-600 font-medium' : 'text-destructive font-semibold'
                }
              >
                {temFaturamento
                  ? '✓ Faturamento do mês baixado'
                  : '✗ Baixar relatório da TabletCloud no Painel'}
              </li>
              <li
                className={
                  temEventos ? 'text-emerald-600 font-medium' : 'text-destructive font-semibold'
                }
              >
                {temEventos
                  ? '✓ Eventos do mês configurados'
                  : '✗ Confirmar se houve eventos e marcar os dias'}
              </li>
              <li
                className={
                  temFuncionarios
                    ? 'text-emerald-600 font-medium'
                    : 'text-destructive font-semibold'
                }
              >
                {temFuncionarios
                  ? '✓ Funcionários cadastrados'
                  : '✗ Cadastrar equipe e porcentagens'}
              </li>
            </ul>
            <div className="flex flex-wrap gap-2 pt-2">
              {!temFaturamento && (
                <Button size="sm" variant="outline" asChild>
                  <Link to="/">Ir ao Painel</Link>
                </Button>
              )}
              {!temEventos && (
                <Button size="sm" variant="outline" asChild>
                  <Link to="/eventos">Ir a Eventos do Mês</Link>
                </Button>
              )}
              {!temFuncionarios && (
                <Button size="sm" variant="outline" asChild>
                  <Link to="/funcionarios">Cadastrar Funcionários</Link>
                </Button>
              )}
            </div>
          </AlertDescription>
        </Alert>
      )}

      {carregando ? (
        <div className="py-16 text-center text-muted-foreground">
          Carregando relatório de comissões...
        </div>
      ) : !relatorio ? (
        <Card className="text-center py-12">
          <CardContent className="space-y-4">
            <FileText className="h-12 w-12 text-muted-foreground mx-auto" aria-hidden="true" />
            <div className="space-y-1">
              <h2 className="text-lg font-semibold">
                Nenhum relatório gerado para {getNomeMes(mes)}/{ano}
              </h2>
              <p className="text-sm text-muted-foreground max-w-md mx-auto">
                Para gerar o relatório, baixe o faturamento no Painel e confirme os dias de evento
                do mês.
              </p>
            </div>
            <Button onClick={() => navigate('/eventos')} className="gap-2">
              <CalendarCheck className="h-4 w-4" aria-hidden="true" />
              Configurar Eventos e Gerar
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          {/* Cards de Métricas Principais */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardHeader className="pb-2">
                <CardDescription className="flex items-center gap-1.5 text-xs">
                  <DollarSign className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                  Faturamento Total (Mês)
                </CardDescription>
                <CardTitle className="text-xl md:text-2xl font-bold">
                  {formatarMoeda(relatorio.faturamento_total)}
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-0 text-xs text-muted-foreground">
                Total importado da TabletCloud
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardDescription className="flex items-center gap-1.5 text-xs">
                  <TrendingUp className="h-3.5 w-3.5 text-blue-600" aria-hidden="true" />
                  Média Diária ({relatorio.dias_no_mes} dias)
                </CardDescription>
                <CardTitle className="text-xl md:text-2xl font-bold text-blue-700 dark:text-blue-400">
                  {formatarMoeda(relatorio.media_diaria)}
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-0 text-xs text-muted-foreground">
                Total ÷ {relatorio.dias_no_mes} dias de competência
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardDescription className="flex items-center gap-1.5 text-xs">
                  <Calendar className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
                  Dias com Evento
                </CardDescription>
                <CardTitle className="text-xl md:text-2xl font-bold text-amber-600 dark:text-amber-400">
                  {relatorio.total_dias_evento} dia(s)
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-0 text-xs text-muted-foreground">
                {relatorio.total_dias_evento > 0
                  ? `Dias: ${relatorio.dias_evento.join(', ')}`
                  : 'Nenhum dia de evento registrado'}
              </CardContent>
            </Card>

            <Card className="bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800">
              <CardHeader className="pb-2">
                <CardDescription className="flex items-center gap-1.5 text-xs text-emerald-800 dark:text-emerald-300 font-medium">
                  <Sparkles className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                  Total a Pagar em Comissões
                </CardDescription>
                <CardTitle className="text-xl md:text-2xl font-bold text-emerald-700 dark:text-emerald-400">
                  {formatarMoeda(relatorio.total_comissoes)}
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-0 text-xs text-emerald-700/80 dark:text-emerald-400/80">
                Soma devida a toda a equipe
              </CardContent>
            </Card>
          </div>

          {/* Tabela de Comissões por Funcionário */}
          <Card>
            <CardHeader className="pb-3 border-b">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <Users className="h-5 w-5 text-primary" aria-hidden="true" />
                    Discriminação por Colaborador
                  </CardTitle>
                  <CardDescription>
                    Cálculo: (Média Diária × % do Funcionário) × {relatorio.total_dias_evento}{' '}
                    dia(s) de evento
                  </CardDescription>
                </div>
                <div className="text-xs text-muted-foreground">
                  Gerado em: {new Date(relatorio.gerado_em).toLocaleString('pt-BR')}
                </div>
              </div>
            </CardHeader>

            <CardContent className="pt-4">
              {relatorio.itens_funcionarios.length === 0 ? (
                <div className="py-8 text-center text-muted-foreground">
                  Nenhum funcionário ativo para comissionamento.
                </div>
              ) : (
                <div className="rounded-md border overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-muted/50">
                        <TableHead scope="col" className="font-semibold">
                          Colaborador
                        </TableHead>
                        <TableHead scope="col" className="text-center font-semibold">
                          % Comissão
                        </TableHead>
                        <TableHead scope="col" className="text-right font-semibold">
                          Comissão por Dia de Evento
                        </TableHead>
                        <TableHead scope="col" className="text-center font-semibold">
                          Dias Aplicados
                        </TableHead>
                        <TableHead scope="col" className="text-right font-semibold">
                          Total a Pagar
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {relatorio.itens_funcionarios.map((item) => {
                        const grupos = item.comissoes_grupo || []
                        return (
                          <TableRow key={item.funcionario_id}>
                            <TableCell className="font-medium text-foreground">
                              <div>{item.nome}</div>
                              {grupos.length > 0 && (
                                <div className="mt-1.5 space-y-1">
                                  {grupos.map((g) => (
                                    <div
                                      key={g.grupo}
                                      className="flex items-center justify-between gap-3 text-xs"
                                    >
                                      <span className="flex items-center gap-1 text-muted-foreground">
                                        <Layers className="h-3 w-3 shrink-0" aria-hidden="true" />
                                        {g.grupo}
                                      </span>
                                      <span className="flex items-center gap-2">
                                        <Badge
                                          variant="outline"
                                          className="font-mono text-[11px] px-1.5 py-0"
                                        >
                                          {g.porcentagem}%
                                        </Badge>
                                        <span className="font-mono">
                                          {g.faturamento_disponivel
                                            ? formatarMoeda(g.comissao_grupo ?? 0)
                                            : '—'}
                                        </span>
                                      </span>
                                    </div>
                                  ))}
                                  {grupos.some((g) => !g.faturamento_disponivel) && (
                                    <p className="text-[11px] text-amber-700 dark:text-amber-400 flex items-start gap-1">
                                      <AlertCircle
                                        className="h-3 w-3 mt-0.5 shrink-0"
                                        aria-hidden="true"
                                      />
                                      Sem faturamento por grupo nos dados baixados — os grupos
                                      marcados com "—" mostram só o % cadastrado, sem valor
                                      calculado.
                                    </p>
                                  )}
                                </div>
                              )}
                            </TableCell>
                            <TableCell className="text-center">
                              <Badge
                                variant="secondary"
                                className="font-mono text-xs"
                                title={
                                  item.porcentagem_do_mes
                                    ? 'Percentual específico deste mês (definido em Comissões do Mês)'
                                    : 'Percentual padrão do cadastro do funcionário'
                                }
                              >
                                {formatarPorcentagem(item.porcentagem)}
                                {item.porcentagem_do_mes && (
                                  <Sparkles
                                    className="ml-1 h-3 w-3 text-primary inline"
                                    aria-hidden="true"
                                  />
                                )}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-right font-mono text-sm text-muted-foreground">
                              {formatarMoeda(item.comissao_diaria)}
                            </TableCell>
                            <TableCell className="text-center font-mono text-sm">
                              {relatorio.total_dias_evento}
                            </TableCell>
                            <TableCell className="text-right font-mono font-bold text-base text-emerald-600 dark:text-emerald-400">
                              {formatarMoeda(item.valor_comissao)}
                            </TableCell>
                          </TableRow>
                        )
                      })}
                    </TableBody>
                  </Table>
                </div>
              )}

              {/* Rodapé com Total Geral */}
              <div className="mt-4 p-4 rounded-lg bg-muted/40 flex flex-col sm:flex-row items-center justify-between gap-3 border">
                <div className="text-xs text-muted-foreground space-y-0.5 text-center sm:text-left">
                  <p className="font-medium text-foreground">Fórmula oficial aplicada:</p>
                  <p>
                    Comissão = ({formatarMoeda(relatorio.faturamento_total)} ÷{' '}
                    {relatorio.dias_no_mes}) × % funcionário × {relatorio.total_dias_evento} dias de
                    evento
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                    Total Geral:
                  </span>
                  <span className="text-xl md:text-2xl font-extrabold text-emerald-600 dark:text-emerald-400">
                    {formatarMoeda(relatorio.total_comissoes)}
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  )
}
