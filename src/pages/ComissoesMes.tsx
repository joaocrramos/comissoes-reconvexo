import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import {
  AlertCircle,
  CalendarCheck,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Layers,
  RefreshCw,
  Save,
  Sparkles,
  Users,
} from 'lucide-react'

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Skeleton } from '@/components/ui/skeleton'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { cn } from '@/lib/utils'
import { getNomeMes, getMesEAnoAtual, NOMES_MESES } from '@/lib/formatters'
import { listarFuncionarios, ComissaoGrupo, Funcionario } from '@/services/funcionarios'
import { listarGruposTabletCloud, GrupoTabletCloud } from '@/services/grupos'
import {
  obterComissoesMes,
  salvarComissoesMes,
  ConfiguracaoComissoesMes,
} from '@/services/comissoesMensais'
import { obterEventosMes, salvarEventosMes, EventosMes } from '@/services/eventos'

/** Estado de edição dos percentuais de um funcionário no mês. */
interface EstadoFuncionario {
  /** null = usar o padrão do cadastro (sem override no mês) */
  porcentagem_geral: number | null
  /** null = usar os grupos do cadastro; lista vazia não é distinguível de zerados */
  grupos: Array<{ grupo: string; porcentagem: number }> | null
}

const DIAS_SEMANA = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']

function formatarPercentual(valor: number): string {
  return `${valor.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}%`
}

export default function ComissoesMesPage() {
  const { mes: mesAtual, ano: anoAtual } = getMesEAnoAtual()
  const [mes, setMes] = useState(mesAtual)
  const [ano, setAno] = useState(anoAtual)

  const [carregando, setCarregando] = useState(true)
  const [salvando, setSalvando] = useState(false)
  const [carregandoGrupos, setCarregandoGrupos] = useState(false)

  const [funcionarios, setFuncionarios] = useState<Funcionario[]>([])
  const [grupos, setGrupos] = useState<GrupoTabletCloud[]>([])
  const [eventos, setEventos] = useState<EventosMes | null>(null)
  const [houveEventos, setHouveEventos] = useState(true)
  const [diasSelecionados, setDiasSelecionados] = useState<number[]>([])
  const [config, setConfig] = useState<ConfiguracaoComissoesMes | null>(null)
  const [edicao, setEdicao] = useState<Record<string, EstadoFuncionario>>({})
  const [configSalva, setConfigSalva] = useState(false)

  const carregarGruposBanco = useCallback(async () => {
    try {
      const lista = await listarGruposTabletCloud()
      setGrupos(lista)
      return lista
    } catch {
      return []
    }
  }, [])

  const carregar = useCallback(async () => {
    try {
      setCarregando(true)
      const [funcs, gruposBanco, evt, cfg] = await Promise.all([
        listarFuncionarios(),
        carregarGruposBanco(),
        obterEventosMes(mes, ano),
        obterComissoesMes(mes, ano),
      ])
      setFuncionarios(funcs)
      setGrupos(gruposBanco)
      setEventos(evt)
      setHouveEventos(evt ? evt.houve_eventos : true)
      setDiasSelecionados(evt?.houve_eventos ? evt.dias_evento : [])
      setConfig(cfg)
      setConfigSalva(Boolean(cfg))

      // Estado de edição: override do mês quando existir; senão null = padrão do cadastro
      const novaEdicao: Record<string, EstadoFuncionario> = {}
      for (const f of funcs) {
        const pctMes = cfg?.porcentagem_geral?.[f.id]
        const gruposMes = cfg?.comissoes_grupo?.[f.id]
        novaEdicao[f.id] = {
          porcentagem_geral: typeof pctMes === 'number' && Number.isFinite(pctMes) ? pctMes : null,
          grupos: gruposMes ? gruposMes.map((g) => ({ ...g })) : null,
        }
      }
      setEdicao(novaEdicao)
    } catch (err) {
      console.error('Erro ao carregar configuração do mês:', err)
      toast.error('Erro ao carregar os dados do mês.')
    } finally {
      setCarregando(false)
    }
  }, [mes, ano, carregarGruposBanco])

  useEffect(() => {
    document.title = `Comissões do Mês — ${getNomeMes(mes)}/${ano}`
    carregar()
  }, [carregar, mes, ano])

  const totalDias = useMemo(() => new Date(ano, mes, 0).getDate(), [mes, ano])
  const primeiroDiaSemana = useMemo(() => new Date(ano, mes - 1, 1).getDay(), [mes, ano])

  const funcionariosAtivos = useMemo(
    () => funcionarios.filter((f) => f.ativo !== false),
    [funcionarios],
  )

  const nomesGrupos = useMemo(() => {
    const nomes = new Set<string>()
    for (const g of grupos) {
      if (g.nome) nomes.add(g.nome)
    }
    // Também grupos usados no cadastro dos funcionários, mesmo sem vir da API
    for (const f of funcionarios) {
      const cg = f.comissoes_grupo
      if (Array.isArray(cg)) {
        for (const g of cg) if (g?.grupo) nomes.add(g.grupo)
      }
    }
    return Array.from(nomes).sort((a, b) => a.localeCompare(b, 'pt-BR'))
  }, [grupos, funcionarios])

  function alterarMes(delta: number) {
    let novoMes = mes + delta
    let novoAno = ano
    if (novoMes < 1) {
      novoMes = 12
      novoAno -= 1
    }
    if (novoMes > 12) {
      novoMes = 1
      novoAno += 1
    }
    setMes(novoMes)
    setAno(novoAno)
  }

  function alternarDia(dia: number) {
    setDiasSelecionados((prev) =>
      prev.includes(dia) ? prev.filter((d) => d !== dia) : [...prev, dia].sort((a, b) => a - b),
    )
  }

  function marcarFimSemana() {
    const fimSemana: number[] = []
    for (let d = 1; d <= totalDias; d++) {
      const dow = new Date(ano, mes - 1, d).getDay()
      if (dow === 0 || dow === 6) fimSemana.push(d)
    }
    setDiasSelecionados(fimSemana)
  }

  async function baixarGrupos() {
    try {
      setCarregandoGrupos(true)
      await listarGruposTabletCloud()
      await carregarGruposBanco()
      toast.success('Grupos atualizados da TabletCloud.')
    } catch (err) {
      console.error('Erro ao carregar grupos da TabletCloud:', err)
      toast.error('Não foi possível carregar os grupos da TabletCloud.')
    } finally {
      setCarregandoGrupos(false)
    }
  }

  function definirPctGeral(id: string, texto: string) {
    const num = texto.trim() === '' ? null : Number(texto.replace(',', '.'))
    setEdicao((prev) => ({
      ...prev,
      [id]: {
        ...prev[id],
        porcentagem_geral: num !== null && Number.isFinite(num) ? num : null,
      },
    }))
  }

  function gruposCadastradosDo(id: string): ComissaoGrupo[] {
    const f = funcionarios.find((x) => x.id === id)
    return f && Array.isArray(f.comissoes_grupo) ? f.comissoes_grupo : []
  }

  function definirPctGrupo(id: string, grupo: string, texto: string) {
    const num = texto.trim() === '' ? null : Number(texto.replace(',', '.'))
    setEdicao((prev) => {
      const atual = prev[id] || { porcentagem_geral: null, grupos: null }
      const base: Array<{ grupo: string; porcentagem: number }> =
        atual.grupos !== null ? [...atual.grupos] : gruposCadastradosDo(id).map((g) => ({ ...g }))
      const idx = base.findIndex((g) => g.grupo === grupo)
      if (num !== null && Number.isFinite(num)) {
        if (idx >= 0) base[idx] = { grupo, porcentagem: num }
        else base.push({ grupo, porcentagem: num })
      } else if (idx >= 0) {
        base.splice(idx, 1)
      }
      return { ...prev, [id]: { ...atual, grupos: base } }
    })
  }

  function alternarGrupoOverride(id: string, grupo: string) {
    setEdicao((prev) => {
      const atual = prev[id] || { porcentagem_geral: null, grupos: null }
      const base: Array<{ grupo: string; porcentagem: number }> =
        atual.grupos !== null ? [...atual.grupos] : []
      if (base.some((g) => g.grupo === grupo)) {
        return { ...prev, [id]: { ...atual, grupos: base.filter((g) => g.grupo !== grupo) } }
      }
      const padrao = gruposCadastradosDo(id).find((g) => g.grupo === grupo)?.porcentagem ?? 0
      return { ...prev, [id]: { ...atual, grupos: [...base, { grupo, porcentagem: padrao }] } }
    })
  }

  function restaurarPadroes(id: string) {
    setEdicao((prev) => ({ ...prev, [id]: { porcentagem_geral: null, grupos: null } }))
  }

  async function handleSalvar() {
    try {
      setSalvando(true)

      // 1) Eventos do mês (mesma coleção eventos_mes da tela "Eventos do mês")
      await salvarEventosMes(mes, ano, houveEventos, diasSelecionados)

      // 2) Percentuais do mês — só envia o que difere do cadastro (overrides)
      const pctGeral: Record<string, number> = {}
      const gruposMes: Record<string, ComissaoGrupo[]> = {}
      for (const f of funcionariosAtivos) {
        const estado = edicao[f.id]
        if (!estado) continue
        if (estado.porcentagem_geral !== null) pctGeral[f.id] = estado.porcentagem_geral
        if (estado.grupos !== null && estado.grupos.length > 0) {
          gruposMes[f.id] = estado.grupos.map((g) => ({
            grupo: g.grupo,
            porcentagem: g.porcentagem,
          }))
        }
      }

      const cfg = await salvarComissoesMes(mes, ano, pctGeral, gruposMes)
      setConfig(cfg)
      setConfigSalva(true)
      toast.success('Configuração do mês salva! Agora gere o Relatório de Comissões.')
    } catch (err) {
      console.error('Erro ao salvar configuração do mês:', err)
      toast.error('Erro ao salvar a configuração do mês.')
    } finally {
      setSalvando(false)
    }
  }

  const mesTemConfig = configSalva
  const contadorOverrides = funcionariosAtivos.filter(
    (f) => edicao[f.id]?.porcentagem_geral !== null || edicao[f.id]?.grupos !== null,
  ).length

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Cabeçalho */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight flex items-center gap-2">
            <ClipboardList className="h-7 w-7 text-primary" aria-hidden="true" />
            Configurar Comissões do Mês
          </h1>
          <p className="text-muted-foreground mt-1 text-sm">
            Defina num só lugar os dias de evento e os percentuais de comissão de {getNomeMes(mes)}/
            {ano}. Depois, gere o Relatório de Comissões.
          </p>
        </div>
      </div>

      {/* Navegação de mês */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex items-center justify-center gap-3">
            <Button
              variant="outline"
              size="icon"
              onClick={() => alterarMes(-1)}
              aria-label="Mês anterior"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </Button>
            <div className="text-center min-w-[9rem]">
              <div className="text-xl font-bold">
                {getNomeMes(mes)} de {ano}
              </div>
              {mes === mesAtual && ano === anoAtual && (
                <Badge variant="secondary" className="mt-1">
                  mês atual
                </Badge>
              )}
            </div>
            <Button
              variant="outline"
              size="icon"
              onClick={() => alterarMes(1)}
              aria-label="Próximo mês"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        </CardContent>
      </Card>

      {carregando ? (
        <div className="space-y-4">
          <Skeleton className="h-64 w-full rounded-lg" />
          <Skeleton className="h-40 w-full rounded-lg" />
        </div>
      ) : (
        <div className="space-y-6">
          {/* 1) Calendário de eventos */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <CalendarDays className="h-5 w-5 text-primary" aria-hidden="true" />
                Dias de evento
              </CardTitle>
              <CardDescription>
                Clique nos dias em que houve evento em {getNomeMes(mes)}. Estes dias alimentam o
                Relatório de Comissões.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex flex-col lg:flex-row gap-6">
                <div className="flex-1">
                  {houveEventos ? (
                    <div>
                      {/* Grade do calendário */}
                      <div className="grid grid-cols-7 gap-1.5">
                        {DIAS_SEMANA.map((d) => (
                          <div
                            key={d}
                            className="text-center text-xs font-semibold text-muted-foreground py-1"
                            aria-hidden="true"
                          >
                            {d}
                          </div>
                        ))}
                        {Array.from({ length: primeiroDiaSemana }).map((_, i) => (
                          <div key={`vazio-${i}`} aria-hidden="true" />
                        ))}
                        {Array.from({ length: totalDias }, (_, i) => i + 1).map((dia) => {
                          const selecionado = diasSelecionados.includes(dia)
                          const hoje =
                            dia === new Date().getDate() && mes === mesAtual && ano === anoAtual
                          return (
                            <button
                              key={dia}
                              type="button"
                              onClick={() => alternarDia(dia)}
                              aria-pressed={selecionado}
                              aria-label={`Dia ${dia} de ${getNomeMes(mes)}${selecionado ? ' (evento)' : ''}`}
                              className={cn(
                                'h-9 rounded-md text-sm font-medium border transition-colors',
                                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                                selecionado
                                  ? 'bg-primary text-primary-foreground border-primary hover:bg-primary/90'
                                  : 'bg-background hover:bg-muted border-border text-foreground',
                                hoje && !selecionado && 'ring-1 ring-primary/50',
                              )}
                            >
                              {dia}
                            </button>
                          )
                        })}
                      </div>
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <Badge variant="secondary">
                          {diasSelecionados.length} dia(s) de evento
                        </Badge>
                        <Button type="button" variant="outline" size="sm" onClick={marcarFimSemana}>
                          Marcar fins de semana
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setDiasSelecionados([])}
                          disabled={diasSelecionados.length === 0}
                        >
                          Limpar
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <Alert>
                      <CalendarCheck className="h-4 w-4" />
                      <AlertTitle>Sem eventos neste mês</AlertTitle>
                      <AlertDescription>
                        Marcado como mês sem eventos. Ative a opção ao lado para editar os dias.
                      </AlertDescription>
                    </Alert>
                  )}
                </div>

                <div className="lg:w-72 shrink-0 space-y-4">
                  <div className="flex items-center justify-between gap-3 rounded-md border p-3">
                    <Label htmlFor="houve-eventos" className="text-sm">
                      Houve eventos neste mês?
                    </Label>
                    <Switch
                      id="houve-eventos"
                      checked={houveEventos}
                      onCheckedChange={setHouveEventos}
                    />
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Desmarque se não houve nenhum evento — o relatório do mês sairá zerado.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* 2) Percentuais por funcionário */}
          <Card>
            <CardHeader>
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <Users className="h-5 w-5 text-primary" aria-hidden="true" />
                    Percentuais de comissão — {getNomeMes(mes)}
                  </CardTitle>
                  <CardDescription>
                    Vazio = usa o percentual do cadastro do funcionário. Preenchido = usa o valor
                    deste mês.
                  </CardDescription>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={baixarGrupos}
                  disabled={carregandoGrupos}
                  className="gap-1.5 self-start"
                >
                  <RefreshCw
                    className={cn('h-4 w-4', carregandoGrupos && 'animate-spin')}
                    aria-hidden="true"
                  />
                  Atualizar grupos (TabletCloud)
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {funcionariosAtivos.length === 0 ? (
                <Alert>
                  <AlertCircle className="h-4 w-4" />
                  <AlertTitle>Nenhum funcionário ativo</AlertTitle>
                  <AlertDescription>
                    Cadastre funcionários na tela{' '}
                    <Link to="/funcionarios" className="underline font-medium">
                      Funcionários
                    </Link>{' '}
                    para configurar percentuais.
                  </AlertDescription>
                </Alert>
              ) : (
                funcionariosAtivos.map((f) => {
                  const estado = edicao[f.id] || { porcentagem_geral: null, grupos: null }
                  const gruposCadastrados: ComissaoGrupo[] = Array.isArray(f.comissoes_grupo)
                    ? f.comissoes_grupo
                    : []
                  const gruposVisiveis = new Set<string>([
                    ...gruposCadastrados.map((g) => g.grupo),
                    ...(estado.grupos ?? []).map((g) => g.grupo),
                  ])
                  const temOverride = estado.porcentagem_geral !== null || estado.grupos !== null
                  return (
                    <div
                      key={f.id}
                      className={cn(
                        'rounded-lg border p-4 space-y-3',
                        temOverride && 'border-primary/40 bg-primary/5',
                      )}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                        <div className="flex-1 min-w-0">
                          <div className="font-medium truncate">{f.nome}</div>
                          <div className="text-xs text-muted-foreground flex items-center gap-2 flex-wrap">
                            <span>Cadastro: {formatarPercentual(f.porcentagem_comissao)}</span>
                            {estado.porcentagem_geral !== null && (
                              <Badge variant="secondary" className="gap-1">
                                <Sparkles className="h-3 w-3" aria-hidden="true" />% do mês
                              </Badge>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Label htmlFor={`pct-${f.id}`} className="text-sm whitespace-nowrap">
                            % do mês
                          </Label>
                          <Input
                            id={`pct-${f.id}`}
                            type="number"
                            inputMode="decimal"
                            min={0}
                            max={100}
                            step="0.01"
                            className="w-24 text-right"
                            value={estado.porcentagem_geral ?? ''}
                            placeholder={`${f.porcentagem_comissao}`}
                            onChange={(e) => definirPctGeral(f.id, e.target.value)}
                          />
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => restaurarPadroes(f.id)}
                            disabled={!temOverride}
                            title="Voltar a usar os percentuais do cadastro"
                          >
                            Usar cadastro
                          </Button>
                        </div>
                      </div>

                      {(gruposVisiveis.size > 0 || nomesGrupos.length > 0) && (
                        <div className="rounded-md bg-muted/40 p-3 space-y-2">
                          <div className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5">
                            <Layers className="h-3.5 w-3.5" aria-hidden="true" />% por grupo de
                            produto
                          </div>
                          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                            {Array.from(gruposVisiveis).map((grupo) => {
                              const doMes = estado.grupos?.find((g) => g.grupo === grupo)
                              const doCadastro = gruposCadastrados.find((g) => g.grupo === grupo)
                              return (
                                <div
                                  key={grupo}
                                  className="flex items-center gap-2 rounded-md border bg-background px-2.5 py-1.5"
                                >
                                  <span className="text-xs flex-1 truncate" title={grupo}>
                                    {grupo}
                                  </span>
                                  <Input
                                    aria-label={`Percentual de ${f.nome} para o grupo ${grupo}`}
                                    type="number"
                                    inputMode="decimal"
                                    min={0}
                                    max={100}
                                    step="0.01"
                                    className="w-20 h-7 text-right text-xs"
                                    value={doMes ? String(doMes.porcentagem) : ''}
                                    placeholder={doCadastro ? String(doCadastro.porcentagem) : '0'}
                                    onChange={(e) => definirPctGrupo(f.id, grupo, e.target.value)}
                                  />
                                  <span className="text-xs text-muted-foreground">%</span>
                                </div>
                              )
                            })}
                          </div>
                          {gruposVisiveis.size === 0 && (
                            <p className="text-xs text-muted-foreground">
                              Nenhum grupo ainda. Clique em "Atualizar grupos (TabletCloud)" para
                              buscar os grupos de produto.
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  )
                })
              )}
            </CardContent>
          </Card>

          {/* 3) Salvar tudo junto */}
          <Card className="border-primary/40">
            <CardContent className="pt-6">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div className="text-sm space-y-1">
                  <p className="font-medium flex items-center gap-2">
                    <Save className="h-4 w-4 text-primary" aria-hidden="true" />
                    {mesTemConfig
                      ? `Configuração de ${getNomeMes(mes)} salva anteriormente.`
                      : `Nenhuma configuração salva para ${getNomeMes(mes)}.`}
                  </p>
                  <p className="text-muted-foreground">
                    Salva os dias de evento e os percentuais de {contadorOverrides} funcionário(s)
                    com ajuste neste mês. Depois, gere o{' '}
                    <Link to="/relatorio" className="underline font-medium">
                      Relatório de Comissões
                    </Link>
                    .
                  </p>
                </div>
                <Button onClick={handleSalvar} disabled={salvando} className="gap-2 shrink-0">
                  {salvando ? (
                    <RefreshCw className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Save className="h-4 w-4" aria-hidden="true" />
                  )}
                  {salvando ? 'Salvando...' : 'Salvar tudo'}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  )
}
