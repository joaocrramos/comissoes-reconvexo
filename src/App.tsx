import { BrowserRouter, Routes, Route, Navigate, Outlet, useLocation } from 'react-router-dom'
import { Toaster } from '@/components/ui/toaster'
import { Toaster as Sonner } from '@/components/ui/sonner'
import { TooltipProvider } from '@/components/ui/tooltip'
import Index from './pages/Index'
import Configuracoes from './pages/Configuracoes'
import EventosMes from './pages/EventosMes'
import Funcionarios from './pages/Funcionarios'
import RelatorioComissoes from './pages/RelatorioComissoes'
import ProdutosUsuario from './pages/ProdutosUsuario'
import Administracao from './pages/Administracao'
import Login from './pages/Login'
import NotFound from './pages/NotFound'
import Layout from './components/Layout'
import { useAuth, usuarioAtual } from './hooks/use-auth'

/** Bloqueia o acesso de quem não está logado. */
function RequireAuth() {
  const { pathname } = useLocation()
  if (!usuarioAtual()) {
    return <Navigate to="/login" replace state={{ from: pathname }} />
  }
  return <Outlet />
}

/** Bloqueia o acesso de quem não é admin (painel de Administração). */
function RequireAdmin() {
  const { pathname } = useLocation()
  const usuario = usuarioAtual()
  if (!usuario) {
    return <Navigate to="/login" replace state={{ from: pathname }} />
  }
  if (usuario.perfil !== 'admin') {
    return <Navigate to="/" replace />
  }
  return <Outlet />
}

const App = () => {
  const { carregando } = useAuth()

  return (
    <BrowserRouter>
      <TooltipProvider>
        <Toaster />
        <Sonner richColors position="top-right" />
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route element={<RequireAuth />}>
            <Route element={<Layout />}>
              <Route path="/" element={<Index />} />
              <Route path="/configuracoes" element={<Configuracoes />} />
              <Route path="/eventos" element={<EventosMes />} />
              <Route path="/funcionarios" element={<Funcionarios />} />
              <Route path="/relatorio" element={<RelatorioComissoes />} />
              <Route path="/produtos-usuario" element={<ProdutosUsuario />} />
              <Route element={<RequireAdmin />}>
                <Route path="/administracao" element={<Administracao />} />
              </Route>
            </Route>
          </Route>
          <Route path="*" element={<Navigate to={usuarioAtual() ? '/' : '/login'} replace />} />
        </Routes>
      </TooltipProvider>
    </BrowserRouter>
  )
}

export default App
