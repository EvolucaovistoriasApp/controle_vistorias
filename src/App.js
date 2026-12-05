import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import 'bootstrap/dist/css/bootstrap.min.css';
import './assets/css/styles.css';
import { authService } from './lib/supabase';

// Páginas
import Login from './pages/Login';
import RecuperarSenha from './pages/RecuperarSenha';
import Dashboard from './pages/Dashboard';
import Imobiliarias from './pages/Imobiliarias';
import Tipos from './pages/Tipos';
import Vistoriadores from './pages/Vistoriadores';
import Consumo from './pages/Consumo';
import Orcamento from './pages/Orcamento';
import Balanco from './pages/Balanco';
import ProcessamentoBalanco from './pages/ProcessamentoBalanco';
import Perfil from './pages/Perfil';

function App() {
  // Estado para verificar se o usuário está autenticado
  const [autenticado, setAutenticado] = React.useState(false);
  const [usuarioLogado, setUsuarioLogado] = React.useState(null);
  const [carregandoAuth, setCarregandoAuth] = React.useState(false);
  const [restaurandoSessao, setRestaurandoSessao] = React.useState(true);

  // Restaurar sessão após F5 / reabrir aba
  React.useEffect(() => {
    let ativo = true;

    const restaurarSessao = async () => {
      try {
        const sessaoLocal = authService.lerSessaoLocal();
        if (!sessaoLocal) return;

        // Mantém o usuário na tela enquanto valida no banco
        setAutenticado(true);
        setUsuarioLogado({
          id: sessaoLocal.id,
          username: sessaoLocal.username,
          nome: sessaoLocal.nome,
          tipo: sessaoLocal.tipo
        });

        const validacao = await authService.validarSessao(sessaoLocal.id);
        if (!ativo) return;

        if (validacao.success) {
          setUsuarioLogado(validacao.user);
          authService.salvarSessao(validacao.user);
          setAutenticado(true);
        } else {
          authService.limparSessao();
          setAutenticado(false);
          setUsuarioLogado(null);
        }
      } catch (error) {
        console.error('Erro ao restaurar sessão:', error);
        if (ativo) {
          // Se a rede falhar, mantém a sessão local para não expulsar o usuário
          const sessaoLocal = authService.lerSessaoLocal();
          if (!sessaoLocal) {
            setAutenticado(false);
            setUsuarioLogado(null);
          }
        }
      } finally {
        if (ativo) setRestaurandoSessao(false);
      }
    };

    restaurarSessao();
    return () => {
      ativo = false;
    };
  }, []);

  // Componente para proteger rotas baseado no tipo de usuário
  const ProtectedRoute = ({ children, allowedRoles = [] }) => {
    if (restaurandoSessao) {
      return (
        <div className="dash-loading" style={{ minHeight: '100vh' }}>
          <div className="spinner-border text-primary" role="status" />
          <p>Restaurando sessão...</p>
        </div>
      );
    }

    if (!autenticado) {
      return <Navigate to="/" />;
    }
    
    if (allowedRoles.length > 0 && !allowedRoles.includes(usuarioLogado?.tipo)) {
      return <Navigate to="/dashboard" />;
    }
    
    return children;
  };

  // Função para autenticar o usuário com Supabase
  const autenticar = async (username, senha) => {
    setCarregandoAuth(true);
    
    try {
      const result = await authService.login(username, senha);
      
      if (result.success) {
        const usuario = {
          id: result.user.id,
          username: result.user.username,
          nome: result.user.nome_completo,
          tipo: result.user.tipo_usuario
        };
        authService.salvarSessao(usuario);
        setUsuarioLogado(usuario);
        setAutenticado(true);
        return true;
      } else {
        console.error('Erro de login:', result.error);
        return false;
      }
    } catch (error) {
      console.error('Erro ao autenticar:', error);
      return false;
    } finally {
      setCarregandoAuth(false);
    }
  };

  // Função para deslogar
  const deslogar = () => {
    authService.limparSessao();
    setAutenticado(false);
    setUsuarioLogado(null);
  };

  if (restaurandoSessao) {
    return (
      <div className="dash-loading" style={{ minHeight: '100vh' }}>
        <div className="spinner-border text-primary" role="status" />
        <p>Carregando...</p>
      </div>
    );
  }

  return (
    <Router>
      <div className="App">
        <Routes>
          <Route 
            path="/" 
            element={autenticado ? <Navigate to="/dashboard" /> : <Login autenticar={autenticar} carregandoAuth={carregandoAuth} />} 
          />
          <Route path="/recuperar-senha" element={<RecuperarSenha />} />
          <Route 
            path="/dashboard" 
            element={
              <ProtectedRoute allowedRoles={['admin', 'vistoriador', 'imobiliaria']}>
                <Dashboard deslogar={deslogar} usuarioLogado={usuarioLogado} />
              </ProtectedRoute>
            } 
          />
          <Route 
            path="/imobiliarias" 
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <Imobiliarias deslogar={deslogar} usuarioLogado={usuarioLogado} />
              </ProtectedRoute>
            } 
          />
          <Route 
            path="/tipos" 
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <Tipos deslogar={deslogar} usuarioLogado={usuarioLogado} />
              </ProtectedRoute>
            } 
          />
          <Route 
            path="/vistoriadores" 
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <Vistoriadores deslogar={deslogar} usuarioLogado={usuarioLogado} />
              </ProtectedRoute>
            } 
          />
          <Route 
            path="/consumo" 
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <Consumo deslogar={deslogar} usuarioLogado={usuarioLogado} />
              </ProtectedRoute>
            } 
          />
          <Route 
            path="/orcamento" 
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <Orcamento deslogar={deslogar} usuarioLogado={usuarioLogado} />
              </ProtectedRoute>
            } 
          />
          <Route 
            path="/balanco" 
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <Balanco deslogar={deslogar} usuarioLogado={usuarioLogado} />
              </ProtectedRoute>
            } 
          />
          <Route 
            path="/processamento-balanco" 
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <ProcessamentoBalanco deslogar={deslogar} usuarioLogado={usuarioLogado} />
              </ProtectedRoute>
            } 
          />
          <Route 
            path="/perfil" 
            element={
              <ProtectedRoute allowedRoles={['admin', 'vistoriador', 'imobiliaria']}>
                <Perfil deslogar={deslogar} usuarioLogado={usuarioLogado} />
              </ProtectedRoute>
            } 
          />
          {/* Rota de redirecionamento para manter compatibilidade */}
          <Route 
            path="/imoveis" 
            element={<Navigate to="/tipos" />} 
          />
          {/* Redirecionamento para páginas não autorizadas */}
          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
      </div>
    </Router>
  );
}

export default App;
