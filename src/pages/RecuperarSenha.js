import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faClipboardCheck,
  faEnvelope,
  faArrowLeft,
  faPaperPlane,
  faCheckCircle
} from '@fortawesome/free-solid-svg-icons';

const RecuperarSenha = () => {
  const [email, setEmail] = useState('');
  const [erro, setErro] = useState('');
  const [sucesso, setSucesso] = useState(false);
  const [carregando, setCarregando] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    setErro('');
    setSucesso(false);
    setCarregando(true);

    if (!email) {
      setErro('Por favor, informe seu email.');
      setCarregando(false);
      return;
    }

    setTimeout(() => {
      setSucesso(true);
      setCarregando(false);
    }, 1500);
  };

  return (
    <div className="auth-screen">
      <div className="auth-ambient" aria-hidden="true">
        <span className="auth-orb auth-orb--a" />
        <span className="auth-orb auth-orb--b" />
        <span className="auth-grid" />
      </div>

      <div className="auth-shell auth-shell--compact">
        <aside className="auth-brand auth-brand--compact">
          <div className="auth-brand-mark">
            <FontAwesomeIcon icon={faClipboardCheck} />
          </div>
          <h1 className="auth-brand-title">Controle de Vistorias</h1>
          <p className="auth-brand-subtitle">
            Recuperação segura de acesso à sua conta.
          </p>
        </aside>

        <main className="auth-panel">
          <div className="auth-panel-inner">
            <header className="auth-panel-header">
              <p className="auth-kicker">Conta</p>
              <h2>Recuperar senha</h2>
              <p className="auth-panel-lead">
                Informe o email cadastrado para receber as instruções.
              </p>
            </header>

            {erro && (
              <div className="auth-alert" role="alert">
                {erro}
              </div>
            )}

            {sucesso ? (
              <div className="auth-success-block">
                <div className="auth-success-icon">
                  <FontAwesomeIcon icon={faCheckCircle} />
                </div>
                <p>
                  Enviamos um email com instruções para redefinir sua senha.
                  Verifique sua caixa de entrada.
                </p>
                <Link to="/" className="auth-submit auth-submit--link">
                  <FontAwesomeIcon icon={faArrowLeft} />
                  Voltar para o login
                </Link>
              </div>
            ) : (
              <form className="auth-form" onSubmit={handleSubmit} noValidate>
                <div className="auth-field">
                  <label htmlFor="formEmail">Email</label>
                  <div className="auth-input-wrap">
                    <FontAwesomeIcon icon={faEnvelope} className="auth-input-icon" />
                    <input
                      id="formEmail"
                      type="email"
                      autoComplete="email"
                      placeholder="Seu email cadastrado"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                      disabled={carregando}
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="auth-submit"
                  disabled={carregando}
                >
                  {carregando ? (
                    <span className="auth-submit-loading">Enviando...</span>
                  ) : (
                    <>
                      Enviar instruções
                      <FontAwesomeIcon icon={faPaperPlane} />
                    </>
                  )}
                </button>
              </form>
            )}

            <footer className="auth-panel-footer">
              <Link to="/" className="auth-back-link">
                <FontAwesomeIcon icon={faArrowLeft} />
                Voltar para o login
              </Link>
            </footer>
          </div>
        </main>
      </div>
    </div>
  );
};

export default RecuperarSenha;
