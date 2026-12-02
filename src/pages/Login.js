import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faBuilding,
  faUser,
  faLock,
  faEye,
  faEyeSlash,
  faArrowRight,
  faClipboardCheck
} from '@fortawesome/free-solid-svg-icons';

const Login = ({ autenticar, carregandoAuth }) => {
  const [usuario, setUsuario] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState('');
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErro('');

    if (!usuario || !senha) {
      setErro('Por favor, preencha todos os campos.');
      return;
    }

    try {
      const sucesso = await autenticar(usuario, senha);
      if (sucesso) {
        navigate('/dashboard');
      } else {
        setErro('Usuário ou senha inválidos.');
      }
    } catch (error) {
      console.error('Erro no login:', error);
      setErro('Erro interno do servidor. Tente novamente.');
    }
  };

  return (
    <div className="auth-screen">
      <div className="auth-ambient" aria-hidden="true">
        <span className="auth-orb auth-orb--a" />
        <span className="auth-orb auth-orb--b" />
        <span className="auth-grid" />
      </div>

      <div className="auth-shell">
        <aside className="auth-brand">
          <div className="auth-brand-mark">
            <FontAwesomeIcon icon={faClipboardCheck} />
          </div>
          <h1 className="auth-brand-title">Controle de Vistorias</h1>
          <p className="auth-brand-subtitle">
            Gerencie vistorias imobiliárias com clareza, agilidade e segurança.
          </p>
          <ul className="auth-brand-points">
            <li>
              <FontAwesomeIcon icon={faBuilding} />
              <span>Acompanhamento por imobiliária</span>
            </li>
            <li>
              <FontAwesomeIcon icon={faClipboardCheck} />
              <span>Fluxo completo da vistoria</span>
            </li>
          </ul>
        </aside>

        <main className="auth-panel">
          <div className="auth-panel-inner">
            <header className="auth-panel-header">
              <p className="auth-kicker">Acesso ao sistema</p>
              <h2>Entrar na conta</h2>
              <p className="auth-panel-lead">
                Use as credenciais fornecidas pelo administrador.
              </p>
            </header>

            {erro && (
              <div className="auth-alert" role="alert">
                {erro}
              </div>
            )}

            <form className="auth-form" onSubmit={handleSubmit} noValidate>
              <div className="auth-field">
                <label htmlFor="formUsuario">Usuário</label>
                <div className="auth-input-wrap">
                  <FontAwesomeIcon icon={faUser} className="auth-input-icon" />
                  <input
                    id="formUsuario"
                    type="text"
                    autoComplete="username"
                    placeholder="Seu nome de usuário"
                    value={usuario}
                    onChange={(e) => setUsuario(e.target.value)}
                    required
                    disabled={carregandoAuth}
                  />
                </div>
              </div>

              <div className="auth-field">
                <div className="auth-label-row">
                  <label htmlFor="formSenha">Senha</label>
                  <Link to="/recuperar-senha" className="auth-inline-link">
                    Esqueceu a senha?
                  </Link>
                </div>
                <div className="auth-input-wrap">
                  <FontAwesomeIcon icon={faLock} className="auth-input-icon" />
                  <input
                    id="formSenha"
                    type={mostrarSenha ? 'text' : 'password'}
                    autoComplete="current-password"
                    placeholder="Sua senha"
                    value={senha}
                    onChange={(e) => setSenha(e.target.value)}
                    required
                    disabled={carregandoAuth}
                  />
                  <button
                    type="button"
                    className="auth-toggle-password"
                    onClick={() => setMostrarSenha((v) => !v)}
                    aria-label={mostrarSenha ? 'Ocultar senha' : 'Mostrar senha'}
                    tabIndex={-1}
                  >
                    <FontAwesomeIcon icon={mostrarSenha ? faEyeSlash : faEye} />
                  </button>
                </div>
              </div>

              <button
                type="submit"
                className="auth-submit"
                disabled={carregandoAuth}
              >
                {carregandoAuth ? (
                  <span className="auth-submit-loading">Entrando...</span>
                ) : (
                  <>
                    Entrar
                    <FontAwesomeIcon icon={faArrowRight} />
                  </>
                )}
              </button>
            </form>

            <footer className="auth-panel-footer">
              Acesso restrito · Contas criadas pelo administrador
            </footer>
          </div>
        </main>
      </div>
    </div>
  );
};

export default Login;
