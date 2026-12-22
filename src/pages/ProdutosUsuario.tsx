import { useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'
import {
  ShoppingBasket,
  Download,
  RefreshCw,
  ChevronDown,
  ChevronRight,
  Users,
  AlertCircle,
  Printer,
} from 'lucide-react'

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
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
  obterRelatorioProdutosUsuario,
  baixarProdutosUsuarioTabletCloud,
  UsuarioProdutos,
} from '@/services/produtosUsuario'
import { NOMES_MESES, getMesEAnoAtual, formatarMoeda } from '@/lib/formatters'

const ANOS = (() => {
  const anoAtual = new Date().getFullYear()
  const anos: number[] = []
  for (let a = anoAtual + 1; a >= anoAtual - 5; a--) anos.push(a)
  return anos
})()

function formatarQuantidade(q: number): string {
  return new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 3 }).format(q)
}

function UsuarioBloco({
  usuario,
  aberto,
  onAlternar,
}: {
  usuario: UsuarioProdutos
  aberto: boolean
  onAlternar: () => void
}) {
  return (
    <div className="border rounded-lg overflow-hidden">
      <button
        type="button"
        onClick={onAlternar}
        aria-expanded={aberto}
        className="w-full flex items-center justify-between gap-3 px-4 py-3 bg-muted/60 hover:bg-muted transition-colors text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span className="flex items-center gap-2 font-semibold text-sm">
          {aberto ? (
            <ChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <ChevronRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          )}
          <Users className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />
          {usuario.nome_usuario}
        </span>
        <span className="flex items-center gap-3 text-xs text-muted-foreground shrink-0">
          <span>{usuario.itens.length} produto(s)</span>
          <span>{usuario.cupons} venda(s)</span>
          <span className="font-mono font-bold text-foreground text-sm">
            {formatarMoeda(usuario.total)}
          </span>
        </span>
      </button>

      {aberto && (
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/30">
                <TableHead scope="col" className="font-semibold w-24">
                  Código
                </TableHead>
                <TableHead scope="col" className="font-semibold">
                  Produto
                </TableHead>
                <TableHead scope="col" className="font-semibold">
                  Grupo
                </TableHead>
                <TableHead scope="col" className="text-center font-semibold w-24">
                  Nº Vendas
                </TableHead>
                <TableHead scope="col" className="text-right font-semibold w-28">
                  Quantidade
                </TableHead>
                <TableHead scope="col" className="text-right font-semibold w-32">
                  Total R$
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {usuario.itens.map((item, idx) => (
                <TableRow key={`${item.codigo}-${idx}`}>
                  <TableCell className="font-mono text-sm">{item.codigo || '—'}</TableCell>
                  <TableCell className="text-sm">{item.nome}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {item.grupo || '—'}
                  </TableCell>
                  <TableCell className="text-center font-mono text-sm">{item.num_vendas}</TableCell>
                  <TableCell className="text-right font-mono text-sm">
                    {formatarQuantidade(item.quantidade)}
                  </TableCell>
                  <TableCell className="text-right font-mono text-sm font-semibold">
                    {formatarMoeda(item.valor_total)}
                  </TableCell>
                </TableRow>
              ))}
              <TableRow className="bg-muted/40 font-semibold">
                <TableCell colSpan={3} className="text-right text-xs uppercase tracking-wide">
                  Total do usuário
                </TableCell>
                <TableCell className="text-center font-mono text-sm">{usuario.cupons}</TableCell>
                <TableCell className="text-right font-mono text-sm">
                  {formatarQuantidade(usuario.itens.reduce((soma, i) => soma + i.quantidade, 0))}
                </TableCell>
                <TableCell className="text-right font-mono text-sm text-emerald-600 dark:text-emerald-400">
                  {formatarMoeda(usuario.total)}
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  )
}

export default function ProdutosUsuarioPage() {
  const atual = getMesEAnoAtual()
  const [mes, setMes] = useState(atual.mes)
  const [ano, setAno] = useState(atual.ano)

  const [relatorio, setRelatorio] =
    useState<Awaited<ReturnType<typeof obterRelatorioProdutosUsuario>>>(null)
  const [carregando, setCarregando] = useState(true)
  const [baixando, setBaixando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [avisoGrupo, setAvisoGrupo] = useState<string | null>(null)
  const [usuariosAbertos, setUsuariosAbertos] = useState<Record<string, boolean>>({})

  useEffect(() => {
    document.title = 'Produtos Vendidos por Usuário — Painel de Comissões TabletCloud'
  }, [])

  useEffect(() => {
    carregar()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mes, ano])

  async function carregar() {
    setCarregando(true)
    setErro(null)
    const rel = await obterRelatorioProdutosUsuario(mes, ano)
    setRelatorio(rel)
    setCarregando(false)
  }

  async function handleBaixar() {
    setBaixando(true)
    setErro(null)
    setAvisoGrupo(null)
    try {
      const resposta = await baixarProdutosUsuarioTabletCloud({ mes, ano })
      const rel = await obterRelatorioProdutosUsuario(mes, ano)
      setRelatorio(rel)
      if (resposta.grupo_ok === false) {
        setAvisoGrupo(
          resposta.aviso_grupo ||
            'Não foi possível preencher o grupo dos produtos — o relatório foi salvo sem grupo.',
        )
        toast.warning(
          'Relatório baixado, mas o grupo dos produtos não pôde ser preenchido (falha na busca de produtos/grupos).',
        )
      } else {
        toast.success(
          `Relatório baixado: ${resposta.usuarios?.length ?? rel?.usuarios.length ?? 0} usuário(s), ` +
            `${resposta.total_cupons ?? 0} cupom(ns) — ${formatarMoeda(resposta.total_geral ?? 0)}`,
        )
      }
    } catch (err) {
      const mensagem =
        err instanceof Error ? err.message : 'Erro desconhecido ao baixar o relatório.'
      setErro(mensagem)
      toast.error('Falha ao baixar o relatório da TabletCloud.')
    } finally {
      setBaixando(false)
    }
  }

  function alternarUsuario(usuarioId: string) {
    setUsuariosAbertos((prev) => ({ ...prev, [usuarioId]: !prev[usuarioId] }))
  }

  function expandirTodos(abrir: boolean) {
    if (!relatorio) return
    const estado: Record<string, boolean> = {}
    for (const u of relatorio.usuarios) estado[u.usuario_id] = abrir
    setUsuariosAbertos(estado)
  }

  const totais = useMemo(() => {
    if (!relatorio) return { produtos: 0, quantidade: 0 }
    let produtos = 0
    let quantidade = 0
    for (const u of relatorio.usuarios) {
      produtos += u.itens.length
      quantidade += u.itens.reduce((soma, i) => soma + i.quantidade, 0)
    }
    return { produtos, quantidade }
  }, [relatorio])

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Cabeçalho */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight flex items-center gap-2">
            <ShoppingBasket className="h-7 w-7 text-primary" aria-hidden="true" />
            Produtos Vendidos por Usuário
          </h1>
          <p className="text-muted-foreground mt-1 text-sm">
            Produtos vendidos por operador, montado a partir dos cupons da TabletCloud. Cupons
            cancelados ou estornados não entram no cálculo.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {relatorio && relatorio.usuarios.length > 0 && (
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                expandirTodos(relatorio.usuarios.every((u) => !usuariosAbertos[u.usuario_id]))
              }
              className="gap-1.5"
            >
              {relatorio.usuarios.every((u) => !usuariosAbertos[u.usuario_id]) ? (
                <>
                  <ChevronDown className="h-4 w-4" aria-hidden="true" />
                  Expandir todos
                </>
              ) : (
                <>
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  Recolher todos
                </>
              )}
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={() => window.print()} className="gap-1.5">
            <Printer className="h-4 w-4" aria-hidden="true" />
            Imprimir
          </Button>
        </div>
      </div>

      {/* Filtros + Download */}
      <Card>
        <CardContent className="pt-6">
          <form
            className="flex flex-col sm:flex-row sm:items-end gap-4"
            onSubmit={(ev) => {
              ev.preventDefault()
              handleBaixar()
            }}
          >
            <div className="space-y-1.5">
              <Label htmlFor="select-mes">Mês de competência</Label>
              <Select value={String(mes)} onValueChange={(v) => setMes(Number(v))}>
                <SelectTrigger id="select-mes" className="w-44">
                  <SelectValue placeholder="Selecione o mês" />
                </SelectTrigger>
                <SelectContent>
                  {NOMES_MESES.map((nome, idx) => (
                    <SelectItem key={idx + 1} value={String(idx + 1)}>
                      {nome}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="select-ano">Ano</Label>
              <Select value={String(ano)} onValueChange={(v) => setAno(Number(v))}>
                <SelectTrigger id="select-ano" className="w-32">
                  <SelectValue placeholder="Ano" />
                </SelectTrigger>
                <SelectContent>
                  {ANOS.map((a) => (
                    <SelectItem key={a} value={String(a)}>
                      {a}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <Button
              type="submit"
              disabled={baixando}
              className="gap-2 sm:ml-auto"
              aria-label={`Baixar produtos vendidos por usuário de ${NOMES_MESES[mes - 1]} de ${ano} da API TabletCloud`}
            >
              {baixando ? (
                <>
                  <RefreshCw className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Baixando... (pode levar alguns minutos)
                </>
              ) : (
                <>
                  <Download className="h-4 w-4" aria-hidden="true" />
                  Baixar da API TabletCloud
                </>
              )}
            </Button>
          </form>
          {relatorio && (
            <p className="text-xs text-muted-foreground mt-3">
              Último download: {new Date(relatorio.baixado_em).toLocaleString('pt-BR')} ·{' '}
              {relatorio.total_cupons} cupom(ns) · {relatorio.total_filiais} filial(is)
            </p>
          )}
        </CardContent>
      </Card>

      {/* Aviso: grupo não pôde ser preenchido */}
      {avisoGrupo && (
        <Alert role="alert">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Grupo dos produtos não preenchido</AlertTitle>
          <AlertDescription>
            <p className="text-sm">{avisoGrupo}</p>
            <p className="text-xs mt-2 text-muted-foreground">
              As vendas foram baixadas normalmente, mas a coluna Grupo ficará com "—". Tente baixar
              novamente mais tarde.
            </p>
          </AlertDescription>
        </Alert>
      )}

      {/* Erro */}
      {erro && (
        <Alert variant="destructive" role="alert">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Erro ao baixar o relatório</AlertTitle>
          <AlertDescription>
            <p className="text-sm">{erro}</p>
            <p className="text-xs mt-2 text-muted-foreground">
              Verifique as credenciais em Configurações OEM e tente novamente.
            </p>
          </AlertDescription>
        </Alert>
      )}

      {/* Conteúdo */}
      {carregando ? (
        <div className="py-16 text-center text-muted-foreground">Carregando relatório...</div>
      ) : !relatorio || relatorio.usuarios.length === 0 ? (
        <Card className="text-center py-12">
          <CardContent className="space-y-4">
            <ShoppingBasket
              className="h-12 w-12 text-muted-foreground mx-auto"
              aria-hidden="true"
            />
            <div className="space-y-1">
              <h2 className="text-lg font-semibold">
                Nenhum dado baixado para {NOMES_MESES[mes - 1]} de {ano}
              </h2>
              <p className="text-sm text-muted-foreground max-w-md mx-auto">
                Clique em "Baixar da API TabletCloud" para consultar os cupons do mês e montar o
                relatório de produtos vendidos por usuário.
              </p>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {/* Resumo */}
          <div className="grid gap-4 sm:grid-cols-3">
            <Card>
              <CardHeader className="pb-2">
                <CardDescription className="text-xs">Usuários com vendas</CardDescription>
                <CardTitle className="text-xl md:text-2xl font-bold">
                  {relatorio.usuarios.length}
                </CardTitle>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardDescription className="text-xs">Produtos distintos</CardDescription>
                <CardTitle className="text-xl md:text-2xl font-bold">{totais.produtos}</CardTitle>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardDescription className="text-xs">Total geral do mês</CardDescription>
                <CardTitle className="text-xl md:text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                  {formatarMoeda(relatorio.total_geral)}
                </CardTitle>
              </CardHeader>
            </Card>
          </div>

          {/* Tabela por usuário */}
          <Card>
            <CardHeader className="pb-3 border-b">
              <CardTitle className="text-lg">
                Produtos por usuário — {NOMES_MESES[mes - 1]} de {ano}
              </CardTitle>
              <CardDescription>
                Clique no nome do usuário para expandir ou recolher os produtos vendidos.
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-4 space-y-3">
              {relatorio.usuarios.map((usuario) => (
                <UsuarioBloco
                  key={usuario.usuario_id}
                  usuario={usuario}
                  aberto={Boolean(usuariosAbertos[usuario.usuario_id])}
                  onAlternar={() => alternarUsuario(usuario.usuario_id)}
                />
              ))}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  )
}
