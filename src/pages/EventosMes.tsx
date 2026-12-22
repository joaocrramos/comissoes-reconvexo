import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import {
  CalendarDays,
  CalendarCheck2,
  CheckCircle2,
  FileText,
  AlertCircle,
  HelpCircle,
  RotateCcw,
} from 'lucide-react'

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { obterEventosMes, salvarEventosMes } from '@/services/eventos'
import { obterFaturamentoMes } from '@/services/faturamentos'
import { listarFuncionarios } from '@/services/funcionarios'
import { salvarRelatorioComissao, getDiasNoMes } from '@/services/relatorios'
import { getMesEAnoAtual, getNomeMes, formatarMoeda } from '@/lib/formatters'

export default function EventosMesPage() {
  const navigate = useNavigate()
  const { mes, ano } = getMesEAnoAtual()
  const diasTotais = getDiasNoMes(mes, ano)

  const [houveEventos, setHouveEventos] = useState<boolean>(false)
  const [diasSelecionados, setDiasSelecionados] = useState<number[]>([])
  const [carregando, setCarregando] = useState<boolean>(true)
  const [salvando, setSalvando] = useState<boolean>(false)
  const [gerandoRelatorio, setGerandoRelatorio] = useState<boolean>(false)

  // Status de faturamento e equipe para pré-requisitos
  const [faturamentoTotal, setFaturamentoTotal] = useState<number | null>(null)
  const [totalFuncionariosAtivos, setTotalFuncionariosAtivos] = useState<number>(0)

  useEffect(() => {
    document.title = `Eventos de ${getNomeMes(mes)}/${ano} | Painel de Comissões`
    async function carregar() {
      try {
        setCarregando(true)
        const [eventos, fat, funcs] = await Promise.all([
          obterEventosMes(mes, ano),
          obterFaturamentoMes(mes, ano),
          listarFuncionarios(),
        ])

        if (eventos) {
          setHouveEventos(eventos.houve_eventos)
          setDiasSelecionados(eventos.dias_evento || [])
        }

        if (fat) {
          setFaturamentoTotal(fat.valor_total)
        }

        setTotalFuncionariosAtivos(funcs.filter((f) => f.ativo).length)
      } catch (err) {
        console.error('Erro ao carregar dados de eventos:', err)
        toast.error('Erro ao carregar os dados de eventos do mês.')
      } finally {
        setCarregando(false)
      }
    }
    carregar()
  }, [mes, ano])

  function toggleDia(dia: number) {
    if (!houveEventos) return
    setDiasSelecionados((prev) => {
      if (prev.includes(dia)) {
        return prev.filter((d) => d !== dia)
      } else {
        return [...prev, dia].sort((a, b) => a - b)
      }
    })
  }

  function selecionarTodosOsFinsDeSemana() {
    if (!houveEventos) return
    const finsDeSemana: number[] = []
    for (let d = 1; d <= diasTotais; d++) {
      const data = new Date(ano, mes - 1, d)
      const diaSemana = data.getDay() // 0 = Domingo, 6 = Sábado
      if (diaSemana === 0 || diaSemana === 6) {
        finsDeSemana.push(d)
      }
    }
    setDiasSelecionados(finsDeSemana)
    toast.info(`${finsDeSemana.length} dias de fim de semana selecionados.`)
  }

  function limparDias() {
    setDiasSelecionados([])
  }

  async function handleSalvarEventos() {
    try {
      setSalvando(true)
      await salvarEventosMes(mes, ano, houveEventos, houveEventos ? diasSelecionados : [])
      toast.success('Eventos do mês salvos com sucesso!')
    } catch (err) {
      console.error('Erro ao salvar eventos:', err)
      toast.error('Erro ao salvar os eventos do mês.')
    } finally {
      setSalvando(false)
    }
  }

  async function handleConfirmarEGerarRelatorio() {
    try {
      setGerandoRelatorio(true)

      // 1. Salva os eventos
      await salvarEventosMes(mes, ano, houveEventos, houveEventos ? diasSelecionados : [])

      // 2. Valida faturamento
      let fat = faturamentoTotal
      if (fat === null) {
        const fatRecord = await obterFaturamentoMes(mes, ano)
        if (fatRecord) {
          fat = fatRecord.valor_total
          setFaturamentoTotal(fat)
        }
      }

      if (fat === null) {
        toast.error(
          'Nenhum faturamento baixado para este mês. Baixe primeiro o relatório no Painel.',
        )
        return
      }

      // 3. Busca colaboradores
      const funcs = await listarFuncionarios()
      if (funcs.length === 0) {
        toast.error(
          'Nenhum funcionário cadastrado. Cadastre pelo menos um funcionário antes de gerar o relatório.',
        )
        return
      }

      // 4. Salva relatório no PocketBase
      await salvarRelatorioComissao({
        mes,
        ano,
        faturamento_total: fat,
        dias_evento: houveEventos ? diasSelecionados : [],
        funcionarios: funcs,
      })

      toast.success('Relatório de comissões gerado com sucesso!')
      navigate('/relatorio')
    } catch (err) {
      console.error('Erro ao gerar relatório:', err)
      toast.error('Erro ao gerar relatório de comissões.')
    } finally {
      setGerandoRelatorio(false)
    }
  }

  // Nomes dos dias da semana
  const diasDaSemanaSiglas = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold tracking-tight flex items-center gap-2">
          <CalendarDays className="h-7 w-7 text-primary" aria-hidden="true" />
          Eventos do Mês — {getNomeMes(mes)} de {ano}
        </h1>
        <p className="text-muted-foreground mt-1">
          Informe se houve feiras, festivais ou eventos neste mês e marque exatamente quais dias
          tiveram evento para cálculo da comissão dos colaboradores.
        </p>
      </div>

      {/* Alertas contextuais */}
      {faturamentoTotal === null && !carregando && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Faturamento do mês ainda não foi baixado</AlertTitle>
          <AlertDescription className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mt-1">
            <span>
              Para gerar o relatório final de comissões, é necessário baixar o faturamento da
              TabletCloud na tela Painel.
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate('/')}
              className="shrink-0 bg-background"
            >
              Ir para o Painel
            </Button>
          </AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader className="pb-4 border-b">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="space-y-1">
              <CardTitle className="text-lg flex items-center gap-2">
                Houve eventos em {getNomeMes(mes)} de {ano}?
              </CardTitle>
              <CardDescription>
                Ative a chave abaixo para indicar que o mês teve dias de evento com comissionamento.
              </CardDescription>
            </div>
            <div className="flex items-center space-x-3 bg-muted/50 p-2 rounded-lg border">
              <Label htmlFor="switch-eventos" className="font-semibold text-sm cursor-pointer">
                {houveEventos ? 'Sim, houve eventos' : 'Não houve eventos'}
              </Label>
              <Switch
                id="switch-eventos"
                checked={houveEventos}
                onCheckedChange={(checked) => {
                  setHouveEventos(checked)
                  if (!checked) {
                    setDiasSelecionados([])
                  }
                }}
              />
            </div>
          </div>
        </CardHeader>

        <CardContent className="pt-6">
          {carregando ? (
            <div className="py-12 text-center text-muted-foreground">
              Carregando dados de eventos...
            </div>
          ) : !houveEventos ? (
            <div className="py-10 text-center space-y-3 bg-muted/20 rounded-lg border border-dashed">
              <CalendarCheck2
                className="h-10 w-10 text-muted-foreground mx-auto"
                aria-hidden="true"
              />
              <div className="max-w-md mx-auto space-y-1">
                <p className="text-base font-medium">Nenhum evento registrado para este mês</p>
                <p className="text-sm text-muted-foreground">
                  Se o mês não teve nenhum dia de evento especial, a comissão dos funcionários será
                  R$ 0,00. Ative a opção acima se houver dias a comissionar.
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="space-y-1">
                  <h2 className="text-base font-semibold flex items-center gap-2">
                    Selecione os dias do mês com evento:
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    Clique nos dias do calendário para marcar ou desmarcar os eventos.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={selecionarTodosOsFinsDeSemana}
                    className="text-xs"
                  >
                    Marcar Fins de Semana
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={limparDias}
                    className="text-xs text-muted-foreground"
                  >
                    <RotateCcw className="h-3 w-3 mr-1" aria-hidden="true" />
                    Limpar
                  </Button>
                </div>
              </div>

              {/* Grid do Mês */}
              <div className="bg-muted/30 p-4 rounded-xl border">
                {/* Legenda dos dias da semana */}
                <div className="grid grid-cols-7 gap-2 mb-2 text-center text-xs font-semibold text-muted-foreground">
                  {diasDaSemanaSiglas.map((sigla, i) => (
                    <div
                      key={sigla}
                      className={i === 0 || i === 6 ? 'text-amber-600 dark:text-amber-400' : ''}
                    >
                      {sigla}
                    </div>
                  ))}
                </div>

                {/* Dias */}
                <div className="grid grid-cols-7 gap-2">
                  {/* Espaços vazios no início do mês */}
                  {Array.from({ length: new Date(ano, mes - 1, 1).getDay() }).map((_, idx) => (
                    <div key={`empty-${idx}`} className="h-12" aria-hidden="true" />
                  ))}

                  {/* Dias do mês */}
                  {Array.from({ length: diasTotais }, (_, i) => i + 1).map((dia) => {
                    const data = new Date(ano, mes - 1, dia)
                    const diaSemana = data.getDay()
                    const isFimDeSemana = diaSemana === 0 || diaSemana === 6
                    const selecionado = diasSelecionados.includes(dia)

                    return (
                      <button
                        key={dia}
                        type="button"
                        onClick={() => toggleDia(dia)}
                        aria-pressed={selecionado}
                        aria-label={`Dia ${dia} de ${getNomeMes(mes)}: ${selecionado ? 'com evento marcado' : 'sem evento'}`}
                        className={`h-12 rounded-lg flex flex-col items-center justify-center text-sm font-medium transition-all relative border ${
                          selecionado
                            ? 'bg-primary text-primary-foreground border-primary shadow-sm ring-2 ring-primary/30 font-bold'
                            : 'bg-background hover:bg-muted text-foreground border-border'
                        }`}
                      >
                        <span>{dia}</span>
                        {selecionado ? (
                          <span className="text-[10px] leading-tight font-semibold uppercase tracking-wider text-primary-foreground/90">
                            Evento
                          </span>
                        ) : isFimDeSemana ? (
                          <span className="text-[9px] text-muted-foreground">
                            {diasDaSemanaSiglas[diaSemana]}
                          </span>
                        ) : null}
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* Resumo dos dias selecionados */}
              <div className="flex flex-wrap items-center gap-2 p-3 bg-primary/5 rounded-lg border border-primary/20">
                <span className="text-sm font-medium text-foreground">
                  Dias com evento selecionados ({diasSelecionados.length}):
                </span>
                {diasSelecionados.length === 0 ? (
                  <span className="text-xs text-muted-foreground italic">
                    Nenhum dia selecionado ainda. Clique nos dias acima.
                  </span>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {diasSelecionados.map((d) => (
                      <Badge key={d} variant="secondary" className="font-mono text-xs">
                        Dia {d}
                      </Badge>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Botões de Ação */}
          <div className="pt-6 border-t mt-6 flex flex-col sm:flex-row items-center justify-between gap-3">
            <Button
              type="button"
              variant="outline"
              disabled={salvando || gerandoRelatorio}
              onClick={handleSalvarEventos}
            >
              {salvando ? 'Salvando...' : 'Apenas Salvar Eventos'}
            </Button>

            <Button
              type="button"
              disabled={salvando || gerandoRelatorio}
              onClick={handleConfirmarEGerarRelatorio}
              className="w-full sm:w-auto flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white"
            >
              <FileText className="h-4 w-4" aria-hidden="true" />
              {gerandoRelatorio ? 'Calculando e gerando...' : 'Confirmar Eventos e Gerar Relatório'}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Informações de apoio */}
      <div className="grid gap-4 sm:grid-cols-2">
        <Card className="bg-muted/30">
          <CardHeader className="py-3">
            <CardTitle className="text-sm flex items-center gap-1.5 font-semibold">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
              Faturamento Vigente do Mês
            </CardTitle>
          </CardHeader>
          <CardContent className="py-2 text-sm space-y-1">
            <p className="font-bold text-lg text-foreground">
              {faturamentoTotal !== null ? formatarMoeda(faturamentoTotal) : 'Não baixado'}
            </p>
            {faturamentoTotal !== null && (
              <p className="text-xs text-muted-foreground">
                Média diária: {formatarMoeda(faturamentoTotal / diasTotais)} ({diasTotais} dias no
                mês)
              </p>
            )}
          </CardContent>
        </Card>

        <Card className="bg-muted/30">
          <CardHeader className="py-3">
            <CardTitle className="text-sm flex items-center gap-1.5 font-semibold">
              <HelpCircle className="h-4 w-4 text-primary" aria-hidden="true" />
              Impacto nos Colaboradores
            </CardTitle>
          </CardHeader>
          <CardContent className="py-2 text-sm space-y-1">
            <p className="font-medium text-foreground">
              {totalFuncionariosAtivos} colaborador(es) ativo(s)
            </p>
            <p className="text-xs text-muted-foreground">
              Multiplicador: {houveEventos ? diasSelecionados.length : 0} dia(s) de evento ×
              porcentagem individual.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
