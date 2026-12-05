import React, { useEffect, useMemo, useState } from 'react';
import { Form, Spinner } from 'react-bootstrap';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faUser,
  faKey,
  faEye,
  faEyeSlash,
  faMobileScreen,
  faDownload,
  faCheckCircle,
  faShieldHalved,
  faBuilding,
  faHardHat,
  faUserShield,
  faShareNodes,
  faPlus
} from '@fortawesome/free-solid-svg-icons';
import DashboardLayout from '../components/DashboardLayout';
import { authService } from '../lib/supabase';

const tipoMeta = {
  admin: { label: 'Administrador', icon: faUserShield },
  vistoriador: { label: 'Vistoriador', icon: faHardHat },
  imobiliaria: { label: 'Imobiliária', icon: faBuilding }
};

const isStandaloneMode = () => {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    window.matchMedia('(display-mode: fullscreen)').matches ||
    window.navigator.standalone === true
  );
};

const isIosDevice = () => {
  if (typeof window === 'undefined') return false;
  const ua = window.navigator.userAgent || '';
  return /iPad|iPhone|iPod/.test(ua) || (window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1);
};

const Perfil = ({ deslogar, usuarioLogado }) => {
  const [formData, setFormData] = useState({
    senhaAtual: '',
    novaSenha: '',
    confirmarSenha: ''
  });
  const [formErrors, setFormErrors] = useState({});
  const [successMessage, setSuccessMessage] = useState('');
  const [showSenhaAtual, setShowSenhaAtual] = useState(false);
  const [showNovaSenha, setShowNovaSenha] = useState(false);
  const [showConfirmarSenha, setShowConfirmarSenha] = useState(false);
  const [carregando, setCarregando] = useState(false);

  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [instalandoApp, setInstalandoApp] = useState(false);
  const [appInstalado, setAppInstalado] = useState(isStandaloneMode);
  const [mostrarAjudaIos, setMostrarAjudaIos] = useState(false);
  const [mensagemInstall, setMensagemInstall] = useState('');

  const ios = useMemo(() => isIosDevice(), []);
  const tipo = tipoMeta[usuarioLogado?.tipo] || tipoMeta.admin;
  const userName = usuarioLogado?.nome || usuarioLogado?.username || 'Usuário';
  const userInitial = String(userName).charAt(0).toUpperCase();

  useEffect(() => {
    const onBeforeInstall = (event) => {
      event.preventDefault();
      setDeferredPrompt(event);
      setMensagemInstall('');
    };

    const onInstalled = () => {
      setAppInstalado(true);
      setDeferredPrompt(null);
      setMensagemInstall('App instalado com sucesso neste dispositivo.');
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);

    if (isStandaloneMode()) {
      setAppInstalado(true);
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData({
      ...formData,
      [name]: value
    });

    if (formErrors[name]) {
      setFormErrors({
        ...formErrors,
        [name]: ''
      });
    }
  };

  const validateForm = () => {
    const errors = {};

    if (!formData.senhaAtual) {
      errors.senhaAtual = 'Senha atual é obrigatória';
    }

    if (!formData.novaSenha) {
      errors.novaSenha = 'Nova senha é obrigatória';
    } else if (formData.novaSenha.length < 4) {
      errors.novaSenha = 'Nova senha deve ter pelo menos 4 caracteres';
    }

    if (!formData.confirmarSenha) {
      errors.confirmarSenha = 'Confirmação de senha é obrigatória';
    } else if (formData.novaSenha !== formData.confirmarSenha) {
      errors.confirmarSenha = 'Senhas não coincidem';
    }

    if (formData.senhaAtual === formData.novaSenha) {
      errors.novaSenha = 'A nova senha deve ser diferente da senha atual';
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!validateForm()) {
      return;
    }

    setCarregando(true);

    try {
      const result = await authService.alterarSenha(
        usuarioLogado.id,
        formData.senhaAtual,
        formData.novaSenha
      );

      if (result.success) {
        setSuccessMessage('Senha alterada com sucesso!');
        setFormData({
          senhaAtual: '',
          novaSenha: '',
          confirmarSenha: ''
        });
        setFormErrors({});

        setTimeout(() => {
          setSuccessMessage('');
        }, 3000);
      } else {
        setFormErrors({ senhaAtual: result.error });
      }
    } catch (error) {
      console.error('Erro ao alterar senha:', error);
      setFormErrors({ senhaAtual: 'Erro interno do servidor. Tente novamente.' });
    } finally {
      setCarregando(false);
    }
  };

  const togglePasswordVisibility = (field) => {
    switch (field) {
      case 'atual':
        setShowSenhaAtual(!showSenhaAtual);
        break;
      case 'nova':
        setShowNovaSenha(!showNovaSenha);
        break;
      case 'confirmar':
        setShowConfirmarSenha(!showConfirmarSenha);
        break;
      default:
        break;
    }
  };

  const handleInstalarApp = async () => {
    setMensagemInstall('');

    if (appInstalado) {
      setMensagemInstall('O app já está instalado neste dispositivo.');
      return;
    }

    if (ios) {
      setMostrarAjudaIos(true);
      return;
    }

    if (!deferredPrompt) {
      setMensagemInstall(
        'A instalação automática ainda não está disponível neste navegador. Use o menu do Chrome e escolha “Instalar app” ou “Adicionar à tela inicial”.'
      );
      return;
    }

    try {
      setInstalandoApp(true);
      deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;

      if (choice.outcome === 'accepted') {
        setMensagemInstall('Instalação iniciada. Confirme na tela do sistema.');
        setAppInstalado(true);
      } else {
        setMensagemInstall('Instalação cancelada. Você pode tentar novamente quando quiser.');
      }
    } catch (error) {
      console.error('Erro ao instalar app:', error);
      setMensagemInstall('Não foi possível abrir o instalador automático. Tente pelo menu do navegador.');
    } finally {
      setDeferredPrompt(null);
      setInstalandoApp(false);
    }
  };

  return (
    <DashboardLayout deslogar={deslogar} usuarioLogado={usuarioLogado}>
      <div className="perfil-page">
        <section className="perfil-hero">
          <div className="perfil-hero__identity">
            <div className="perfil-avatar" aria-hidden="true">
              {userInitial}
            </div>
            <div>
              <p className="perfil-kicker">Conta profissional</p>
              <h2>{userName}</h2>
              <p className="perfil-hero__lead">
                Gerencie credenciais e instale o app para operação de campo no celular.
              </p>
            </div>
          </div>
          <div className="perfil-hero__badge">
            <FontAwesomeIcon icon={tipo.icon} />
            <span>{tipo.label}</span>
          </div>
        </section>

        <div className="perfil-grid">
          <section className="perfil-card">
            <header className="perfil-card__head">
              <div className="perfil-card__icon">
                <FontAwesomeIcon icon={faUser} />
              </div>
              <div>
                <h3>Dados da conta</h3>
                <p>Informações de acesso ao sistema</p>
              </div>
            </header>

            <div className="perfil-info-grid">
              <div className="perfil-info-item">
                <span>Usuário</span>
                <strong>{usuarioLogado?.username || '—'}</strong>
              </div>
              <div className="perfil-info-item">
                <span>Nome completo</span>
                <strong>{usuarioLogado?.nome || '—'}</strong>
              </div>
              <div className="perfil-info-item">
                <span>Tipo de conta</span>
                <strong className="perfil-role">
                  <FontAwesomeIcon icon={tipo.icon} />
                  {tipo.label}
                </strong>
              </div>
              <div className="perfil-info-item">
                <span>Segurança</span>
                <strong className="perfil-role perfil-role--mint">
                  <FontAwesomeIcon icon={faShieldHalved} />
                  Acesso autenticado
                </strong>
              </div>
            </div>
          </section>

          <section className="perfil-card perfil-card--install">
            <header className="perfil-card__head">
              <div className="perfil-card__icon perfil-card__icon--mint">
                <FontAwesomeIcon icon={faMobileScreen} />
              </div>
              <div>
                <h3>Instalar no celular</h3>
                <p>Atalho na tela inicial, como um app nativo</p>
              </div>
            </header>

            <div className="perfil-install-body">
              {appInstalado ? (
                <div className="perfil-install-status is-ok">
                  <FontAwesomeIcon icon={faCheckCircle} />
                  <div>
                    <strong>App já instalado</strong>
                    <span>Você está usando o modo aplicativo neste dispositivo.</span>
                  </div>
                </div>
              ) : (
                <>
                  <p className="perfil-install-copy">
                    Instale o Controle de Vistorias no smartphone para abrir mais rápido,
                    em tela cheia, com visual profissional de campo.
                  </p>

                  <button
                    type="button"
                    className="dash-btn dash-btn--primary perfil-install-btn"
                    onClick={handleInstalarApp}
                    disabled={instalandoApp}
                  >
                    {instalandoApp ? (
                      <>
                        <Spinner animation="border" size="sm" />
                        Abrindo instalador...
                      </>
                    ) : (
                      <>
                        <FontAwesomeIcon icon={faDownload} />
                        {ios ? 'Como instalar no iPhone' : 'Instalar app no celular'}
                      </>
                    )}
                  </button>

                  {ios && mostrarAjudaIos && (
                    <ol className="perfil-ios-steps">
                      <li>
                        Toque em <strong>Compartilhar</strong>{' '}
                        <FontAwesomeIcon icon={faShareNodes} /> na barra do Safari
                      </li>
                      <li>
                        Escolha <strong>Adicionar à Tela de Início</strong>{' '}
                        <FontAwesomeIcon icon={faPlus} />
                      </li>
                      <li>Confirme em <strong>Adicionar</strong></li>
                    </ol>
                  )}
                </>
              )}

              {mensagemInstall && (
                <div className="perfil-install-msg" role="status">
                  {mensagemInstall}
                </div>
              )}
            </div>
          </section>
        </div>

        <section className="perfil-card perfil-card--password">
          <header className="perfil-card__head">
            <div className="perfil-card__icon">
              <FontAwesomeIcon icon={faKey} />
            </div>
            <div>
              <h3>Alterar senha</h3>
              <p>Mantenha o acesso seguro à operação</p>
            </div>
          </header>

          {successMessage && (
            <div className="perfil-alert perfil-alert--ok" role="status">
              {successMessage}
            </div>
          )}

          <Form className="perfil-password-form" onSubmit={handleSubmit}>
            <Form.Group className="perfil-field">
              <Form.Label>Senha atual</Form.Label>
              <div className="perfil-input-wrap">
                <Form.Control
                  type={showSenhaAtual ? 'text' : 'password'}
                  name="senhaAtual"
                  value={formData.senhaAtual}
                  onChange={handleInputChange}
                  isInvalid={!!formErrors.senhaAtual}
                  placeholder="Digite sua senha atual"
                  disabled={carregando}
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  className="perfil-eye-btn"
                  onClick={() => togglePasswordVisibility('atual')}
                  disabled={carregando}
                  aria-label={showSenhaAtual ? 'Ocultar senha' : 'Mostrar senha'}
                >
                  <FontAwesomeIcon icon={showSenhaAtual ? faEyeSlash : faEye} />
                </button>
                <Form.Control.Feedback type="invalid">
                  {formErrors.senhaAtual}
                </Form.Control.Feedback>
              </div>
            </Form.Group>

            <div className="perfil-password-grid">
              <Form.Group className="perfil-field">
                <Form.Label>Nova senha</Form.Label>
                <div className="perfil-input-wrap">
                  <Form.Control
                    type={showNovaSenha ? 'text' : 'password'}
                    name="novaSenha"
                    value={formData.novaSenha}
                    onChange={handleInputChange}
                    isInvalid={!!formErrors.novaSenha}
                    placeholder="Digite a nova senha"
                    disabled={carregando}
                    autoComplete="new-password"
                  />
                  <button
                    type="button"
                    className="perfil-eye-btn"
                    onClick={() => togglePasswordVisibility('nova')}
                    disabled={carregando}
                    aria-label={showNovaSenha ? 'Ocultar senha' : 'Mostrar senha'}
                  >
                    <FontAwesomeIcon icon={showNovaSenha ? faEyeSlash : faEye} />
                  </button>
                  <Form.Control.Feedback type="invalid">
                    {formErrors.novaSenha}
                  </Form.Control.Feedback>
                </div>
              </Form.Group>

              <Form.Group className="perfil-field">
                <Form.Label>Confirmar nova senha</Form.Label>
                <div className="perfil-input-wrap">
                  <Form.Control
                    type={showConfirmarSenha ? 'text' : 'password'}
                    name="confirmarSenha"
                    value={formData.confirmarSenha}
                    onChange={handleInputChange}
                    isInvalid={!!formErrors.confirmarSenha}
                    placeholder="Confirme a nova senha"
                    disabled={carregando}
                    autoComplete="new-password"
                  />
                  <button
                    type="button"
                    className="perfil-eye-btn"
                    onClick={() => togglePasswordVisibility('confirmar')}
                    disabled={carregando}
                    aria-label={showConfirmarSenha ? 'Ocultar senha' : 'Mostrar senha'}
                  >
                    <FontAwesomeIcon icon={showConfirmarSenha ? faEyeSlash : faEye} />
                  </button>
                  <Form.Control.Feedback type="invalid">
                    {formErrors.confirmarSenha}
                  </Form.Control.Feedback>
                </div>
              </Form.Group>
            </div>

            <div className="perfil-password-actions">
              <button
                type="submit"
                className="dash-btn dash-btn--primary"
                disabled={carregando}
              >
                {carregando ? (
                  <>
                    <Spinner animation="border" size="sm" />
                    Alterando...
                  </>
                ) : (
                  <>
                    <FontAwesomeIcon icon={faKey} />
                    Alterar senha
                  </>
                )}
              </button>
            </div>
          </Form>
        </section>
      </div>
    </DashboardLayout>
  );
};

export default Perfil;
