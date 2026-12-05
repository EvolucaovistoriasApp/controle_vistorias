import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faBars,
  faTimes,
  faHome,
  faBuilding,
  faHouseUser,
  faUserTie,
  faBoxes,
  faSignOutAlt,
  faUser,
  faCalculator,
  faChartLine,
  faSync,
  faClipboardCheck
} from '@fortawesome/free-solid-svg-icons';

const DashboardLayout = ({ children, deslogar, usuarioLogado }) => {
  const [isMobile, setIsMobile] = useState(window.innerWidth <= 768);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    let timeoutId = null;

    const handleResize = () => {
      if (timeoutId) clearTimeout(timeoutId);

      timeoutId = setTimeout(() => {
        const mobile = window.innerWidth <= 768;
        setIsMobile(mobile);
        // Menu retrátil: fecha ao mudar o breakpoint para não “roubar” largura
        setSidebarOpen(false);
      }, 150);
    };

    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      if (timeoutId) clearTimeout(timeoutId);
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setSidebarOpen(false);
    };

    if (sidebarOpen) {
      document.addEventListener('keydown', onKeyDown);
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }

    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = '';
    };
  }, [sidebarOpen]);

  const toggleSidebar = () => setSidebarOpen((open) => !open);
  const closeSidebar = () => setSidebarOpen(false);

  const navigateTo = (path) => {
    navigate(path);
    setSidebarOpen(false);
  };

  const isActive = (path) => location.pathname === path;

  const getAllMenuItems = () => [
    { path: '/dashboard', icon: faHome, label: 'Dashboard', roles: ['admin', 'vistoriador', 'imobiliaria'] },
    { path: '/imobiliarias', icon: faBuilding, label: 'Imobiliárias', roles: ['admin'] },
    { path: '/tipos', icon: faHouseUser, label: 'Tipos', roles: ['admin'] },
    { path: '/vistoriadores', icon: faUserTie, label: 'Vistoriadores', roles: ['admin'] },
    { path: '/consumo', icon: faBoxes, label: 'Consumo', roles: ['admin'] },
    { path: '/orcamento', icon: faCalculator, label: 'Orçamento', roles: ['admin'] },
    { path: '/balanco', icon: faChartLine, label: 'Balanço', roles: ['admin'] },
    { path: '/processamento-balanco', icon: faSync, label: 'Processar Balanço', roles: ['admin'] },
    { path: '/perfil', icon: faUser, label: 'Meu Perfil', roles: ['admin', 'vistoriador', 'imobiliaria'] }
  ];

  const menuItems = getAllMenuItems().filter((item) =>
    item.roles.includes(usuarioLogado?.tipo || 'admin')
  );

  const pageTitles = {
    '/dashboard': 'Dashboard',
    '/imobiliarias': 'Imobiliárias',
    '/tipos': 'Tipos',
    '/vistoriadores': 'Vistoriadores',
    '/consumo': 'Consumo',
    '/orcamento': 'Orçamento',
    '/balanco': 'Balanço',
    '/processamento-balanco': 'Processar Balanço',
    '/perfil': 'Meu Perfil'
  };

  const currentTitle = pageTitles[location.pathname] || 'Controle de Vistorias';

  const tipoLabel = {
    admin: 'Administrador',
    vistoriador: 'Vistoriador',
    imobiliaria: 'Imobiliária'
  };

  const userName =
    usuarioLogado?.nome ||
    usuarioLogado?.usuario ||
    usuarioLogado?.email ||
    'Usuário';

  const userInitial = String(userName).charAt(0).toUpperCase();

  return (
    <div
      className={`app-shell ${isMobile ? 'app-shell--mobile' : 'app-shell--desktop'} ${
        sidebarOpen ? 'is-sidebar-open' : ''
      }`}
    >
      {sidebarOpen && (
        <button
          type="button"
          className="app-sidebar-backdrop"
          aria-label="Fechar menu"
          onClick={closeSidebar}
        />
      )}

      <aside
        className={`app-sidebar ${sidebarOpen ? 'is-open' : ''}`}
        aria-hidden={!sidebarOpen}
      >
        <div className="app-sidebar-brand">
          <div className="app-brand-mark" aria-hidden="true">
            <FontAwesomeIcon icon={faClipboardCheck} />
          </div>
          <div className="app-brand-copy">
            <strong>Controle de Vistorias</strong>
            <span>Engenharia &amp; operações</span>
          </div>
          <button
            type="button"
            className="app-sidebar-close"
            onClick={closeSidebar}
            aria-label="Fechar menu"
          >
            <FontAwesomeIcon icon={faTimes} />
          </button>
        </div>

        <nav className="app-sidebar-nav" aria-label="Menu principal">
          {menuItems.map((item) => (
            <button
              key={item.path}
              type="button"
              className={`app-nav-item ${isActive(item.path) ? 'is-active' : ''}`}
              onClick={() => navigateTo(item.path)}
              tabIndex={sidebarOpen ? 0 : -1}
            >
              <FontAwesomeIcon icon={item.icon} />
              <span>{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="app-sidebar-footer">
          <div className="app-user-chip">
            <span className="app-user-avatar">{userInitial}</span>
            <div className="app-user-meta">
              <strong>{userName}</strong>
              <span>{tipoLabel[usuarioLogado?.tipo] || 'Usuário'}</span>
            </div>
          </div>
          <button
            type="button"
            className="app-nav-item app-nav-item--danger"
            onClick={deslogar}
            tabIndex={sidebarOpen ? 0 : -1}
          >
            <FontAwesomeIcon icon={faSignOutAlt} />
            <span>Sair</span>
          </button>
        </div>
      </aside>

      <div className="app-main">
        <header className="app-topbar">
          <div className="app-topbar-left">
            <button
              type="button"
              className="app-icon-btn"
              onClick={toggleSidebar}
              aria-label={sidebarOpen ? 'Fechar menu' : 'Abrir menu'}
              aria-expanded={sidebarOpen}
            >
              <FontAwesomeIcon icon={sidebarOpen ? faTimes : faBars} />
            </button>
            <div className="app-topbar-titles">
              <p className="app-topbar-kicker">Controle de Vistorias</p>
              <h1>{currentTitle}</h1>
            </div>
          </div>

          <div className="app-topbar-right">
            {!isMobile && (
              <div className="app-topbar-user">
                <span className="app-user-avatar app-user-avatar--sm">{userInitial}</span>
                <div className="app-user-meta">
                  <strong>{userName}</strong>
                  <span>{tipoLabel[usuarioLogado?.tipo] || 'Usuário'}</span>
                </div>
              </div>
            )}
            <button
              type="button"
              className="app-logout-btn"
              onClick={deslogar}
              aria-label="Sair"
            >
              <FontAwesomeIcon icon={faSignOutAlt} />
              {!isMobile && <span>Sair</span>}
            </button>
          </div>
        </header>

        <div className="app-content">{children}</div>
      </div>
    </div>
  );
};

export default DashboardLayout;
