/* Main App Component - Handles routing (using react-router-dom), query client and other providers - use this file to add all routes */
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { Toaster } from '@/components/ui/toaster'
import { Toaster as Sonner } from '@/components/ui/sonner'
import { TooltipProvider } from '@/components/ui/tooltip'
import Index from './pages/Index'
import Configuracoes from './pages/Configuracoes'
import EventosMes from './pages/EventosMes'
import Funcionarios from './pages/Funcionarios'
import RelatorioComissoes from './pages/RelatorioComissoes'
import ProdutosUsuario from './pages/ProdutosUsuario'
import NotFound from './pages/NotFound'
import Layout from './components/Layout'

const App = () => (
  <BrowserRouter>
    <TooltipProvider>
      <Toaster />
      <Sonner richColors position="top-right" />
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<Index />} />
          <Route path="/configuracoes" element={<Configuracoes />} />
          <Route path="/eventos" element={<EventosMes />} />
          <Route path="/funcionarios" element={<Funcionarios />} />
          <Route path="/relatorio" element={<RelatorioComissoes />} />
          <Route path="/produtos-usuario" element={<ProdutosUsuario />} />
        </Route>
        <Route path="*" element={<NotFound />} />
      </Routes>
    </TooltipProvider>
  </BrowserRouter>
)

export default App
