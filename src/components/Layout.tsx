import { useEffect, useRef, useState } from 'react'
import { Outlet, NavLink, useLocation, Link, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard,
  KeyRound,
  CalendarDays,
  Percent,
  Users,
  FileText,
  ShoppingBasket,
  Menu,
  Sparkles,
  Settings2,
  LogOut,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet'
import { useAuth } from '@/hooks/use-auth'

const navItems = [
  { path: '/', label: 'Painel', icon: LayoutDashboard },
  { path: '/eventos', label: 'Eventos do Mês', icon: CalendarDays },
  { path: '/comissoes-mes', label: 'Comissões do Mês', icon: Percent },
  { path: '/funcionarios', label: 'Funcionários', icon: Users },
  { path: '/relatorio', label: 'Relatório de Comissões', icon: FileText },
  { path: '/produtos-usuario', label: 'Produtos Vendidos por Usuário', icon: ShoppingBasket },
  { path: '/configuracoes', label: 'Configurações OEM', icon: KeyRound },
]

const adminItem = { path: '/administracao', label: 'Administração', icon: Settings2 }

export default function Layout() {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const mainRef = useRef<HTMLElement>(null)
  const lastPath = useRef(pathname)
  const [mobileOpen, setMobileOpen] = useState(false)
  const { usuario, isAdmin, sair } = useAuth()

  useEffect(() => {
    if (lastPath.current === pathname) return
    lastPath.current = pathname
    window.scrollTo({ top: 0, behavior: 'instant' })
    mainRef.current?.focus({ preventScroll: true })
    setMobileOpen(false)
  }, [pathname])

  function handleSair() {
    sair()
    navigate('/login', { replace: true })
  }

  const itensNav = isAdmin ? [...navItems, adminItem] : navItems

  return (
    <div className="min-h-dvh flex flex-col bg-background text-foreground">
      {/* Skip link para acessibilidade */}
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-primary focus:text-primary-foreground focus:px-4 focus:py-2 focus:ring-2 focus:ring-ring"
      >
        Pular para o conteúdo principal
      </a>

      {/* Header com navegação desktop e mobile */}
      <header className="sticky top-0 z-40 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container max-w-7xl mx-auto flex h-16 items-center justify-between px-4 sm:px-6 gap-3">
          {/* Logo e Nome do Sistema */}
          <Link
            to="/"
            className="flex items-center gap-2.5 font-bold text-lg tracking-tight transition-opacity hover:opacity-90 shrink-0"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-sm">
              <Sparkles className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="flex flex-col leading-none">
              <span className="text-sm font-semibold text-primary">TabletCloud</span>
              <span className="text-xs text-muted-foreground font-normal">Painel de Comissões</span>
            </div>
          </Link>

          {/* Navegação Desktop */}
          <nav aria-label="Navegação Principal" className="hidden lg:flex items-center space-x-1">
            {itensNav.map((item) => {
              const Icon = item.icon
              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  end={item.path === '/'}
                  className={({ isActive }) =>
                    `flex items-center gap-1.5 px-2.5 py-2 text-xs font-medium rounded-md transition-colors ${
                      isActive
                        ? 'bg-primary text-primary-foreground shadow-sm font-semibold'
                        : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                    }`
                  }
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </NavLink>
              )
            })}
          </nav>

          {/* Usuário logado + Sair (desktop) */}
          <div className="hidden lg:flex items-center gap-3 shrink-0">
            {usuario && (
              <div className="text-right leading-tight">
                <div className="text-xs font-semibold">{usuario.nome}</div>
                <div className="text-[11px] text-muted-foreground">
                  {usuario.perfil === 'admin' ? 'Administrador' : 'Usuário'}
                </div>
              </div>
            )}
            <Button variant="outline" size="sm" onClick={handleSair} aria-label="Sair do sistema">
              <LogOut className="h-4 w-4" aria-hidden="true" />
              Sair
            </Button>
          </div>

          {/* Menu Mobile Sheet */}
          <div className="flex lg:hidden">
            <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon" aria-label="Abrir menu de navegação">
                  <Menu className="h-5 w-5" />
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="w-72">
                <SheetHeader className="text-left border-b pb-4">
                  <SheetTitle className="text-base font-bold flex items-center gap-2">
                    <Sparkles className="h-5 w-5 text-primary" aria-hidden="true" />
                    TabletCloud Comissões
                  </SheetTitle>
                  <SheetDescription className="text-xs">
                    {usuario ? `Conectado como ${usuario.nome}` : 'Navegação interna do painel'}
                  </SheetDescription>
                </SheetHeader>
                <nav aria-label="Navegação Mobile" className="flex flex-col space-y-1 mt-4">
                  {itensNav.map((item) => {
                    const Icon = item.icon
                    return (
                      <NavLink
                        key={item.path}
                        to={item.path}
                        end={item.path === '/'}
                        onClick={() => setMobileOpen(false)}
                        className={({ isActive }) =>
                          `flex items-center gap-2.5 px-3 py-2.5 text-sm font-medium rounded-md transition-colors ${
                            isActive
                              ? 'bg-primary text-primary-foreground font-semibold'
                              : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                          }`
                        }
                      >
                        <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>{item.label}</span>
                      </NavLink>
                    )
                  })}
                </nav>
                {usuario && (
                  <div className="mt-4 pt-4 border-t">
                    <div className="px-3 text-xs text-muted-foreground mb-2">
                      <span className="font-semibold text-foreground block">{usuario.nome}</span>
                      {usuario.perfil === 'admin' ? 'Administrador' : 'Usuário comum'}
                    </div>
                    <Button
                      variant="outline"
                      className="w-full"
                      onClick={() => {
                        setMobileOpen(false)
                        handleSair()
                      }}
                    >
                      <LogOut className="h-4 w-4" aria-hidden="true" />
                      Sair
                    </Button>
                  </div>
                )}
              </SheetContent>
            </Sheet>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main
        id="main"
        ref={mainRef}
        tabIndex={-1}
        className="flex-1 container max-w-7xl mx-auto px-4 sm:px-6 py-6 md:py-8 focus:outline-none"
      >
        <Outlet />
      </main>

      {/* Footer */}
      <footer className="border-t py-4 text-center text-xs text-muted-foreground">
        <div className="container max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>Painel de Comissões TabletCloud — Uso Interno</span>
          <span className="font-mono text-[11px]">
            Integrado com API TabletCloud (api.tabletcloud.com.br)
          </span>
        </div>
      </footer>
    </div>
  )
}
