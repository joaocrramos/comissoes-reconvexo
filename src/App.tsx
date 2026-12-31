import { BrowserRouter, Routes, Route, Navigate, Outlet, useLocation } from 'react-router-dom'
import { Toaster } from '@/components/ui/toaster'
import { Toaster as Sonner } from '@/components/ui/sonner'
import { TooltipProvider } from '@/components/ui/tooltip'
import Index from './pages/Index'
import Configuracoes from './pages/Configuracoes'
import EventosMes from './pages/EventosMes'
import ComissoesMes from './pages/ComissoesMes'
import Funcionarios from './pages/Funcionarios'
import RelatorioComissoes from './pages/RelatorioComissoes'
import ProdutosUsuario from './pages/ProdutosUsuario'
import Administracao from './pages/Administracao'
import Login from './pages/Login'
import NotFound from './pages/NotFound'
import Layout from './components/Layout'
import { useAuthSync, usuarioAtual } from './hooks/use-auth'

/** Bloqueia o acesso de quem não está logado. */
function RequireAuth() {
  const { pathname } = useLocation()
  const { carregando } = useAuthSync()
  // Aguarda a hidratação do authStore (localStorage) antes de decidir,
  // para não derrubar a sessão restaurada com um redirect prematuro.
  if (carregando) {
    return (
      <div className="min-h-dvh flex items-center justify-center" role="status">
        <span className="sr-only">Carregando sessão…</span>
      </div>
    )
  }
  if (!usuarioAtual()) {
    return <Navigate to="/login" replace state={{ from: pathname }} />
  }
  return <Outlet />
}

/** Bloqueia o acesso de quem não é admin (painel de Administração). */
function RequireAdmin() {
  const { pathname } = useLocation()
  const { carregando } = useAuthSync()
  if (carregando) {
    return (
      <div className="min-h-dvh flex items-center justify-center" role="status">
        <span className="sr-only">Carregando sessão…</span>
      </div>
    )
  }
  const usuario = usuarioAtual()
  if (!usuario) {
    return <Navigate to="/login" replace state={{ from: pathname }} />
  }
  if (usuario.perfil !== 'admin') {
    return <Navigate to="/" replace />
  }
  return <Outlet />
}

/** Com sessão ativa, /login não faz sentido: entra direto no painel.
 *  Assina o authStore para re-renderizar no instante em que o login
 *  (ou o bootstrap do primeiro acesso) salva a sessão. */
function RedirectSeLogado() {
  const { carregando } = useAuthSync()
  if (carregando) {
    return <Login />
  }
  if (usuarioAtual()) {
    return <Navigate to="/" replace />
  }
  return <Login />
}

const App = () => {
  return (
    <BrowserRouter>
      <TooltipProvider>
        <Toaster />
        <Sonner richColors position="top-right" />
        <Routes>
          <Route path="/login" element={<RedirectSeLogado />} />
          <Route element={<RequireAuth />}>
            <Route element={<Layout />}>
              <Route path="/" element={<Index />} />
              <Route path="/configuracoes" element={<Configuracoes />} />
              <Route path="/eventos" element={<EventosMes />} />
              <Route path="/comissoes-mes" element={<ComissoesMes />} />
              <Route path="/funcionarios" element={<Funcionarios />} />
              <Route path="/relatorio" element={<RelatorioComissoes />} />
              <Route path="/produtos-usuario" element={<ProdutosUsuario />} />
              <Route element={<RequireAdmin />}>
                <Route path="/administracao" element={<Administracao />} />
              </Route>
            </Route>
          </Route>
          {/* Rota desconhecida: vai para o painel; sem sessão, o RequireAuth
              manda para /login após a hidratação do authStore. */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </TooltipProvider>
    </BrowserRouter>
  )
}

export default App
