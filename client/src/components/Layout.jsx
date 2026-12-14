import React, { useEffect, useRef, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  Award,
  Briefcase,
  Calendar,
  ChevronDown,
  FileSpreadsheet,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Users,
  X,
} from 'lucide-react';
import CustomSelect from './CustomSelect.jsx';
import {
  formatShortFyLabel,
  getFinancialYearOptions,
} from '../utils/financialYear.js';

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', mobileLabel: 'Home', icon: LayoutDashboard, end: true },
  { to: '/lms', label: 'Life Mitras', mobileLabel: 'LMs', icon: Users, end: false },
  { to: '/businesses', label: 'Businesses', mobileLabel: 'Business', icon: Briefcase, end: false },
  { to: '/club-norms', label: 'Club Norms', mobileLabel: 'Clubs', icon: Award, end: false },
  { to: '/reports', label: 'Reports', mobileLabel: 'Reports', icon: FileSpreadsheet, end: false },
];

export default function Layout({
  user,
  financialYear,
  onFinancialYearChange,
  onOpenChangePassword,
  onLogout,
  children,
}) {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const profileMenuRef = useRef(null);
  const location = useLocation();
  const fyOptions = getFinancialYearOptions();
  const shortFyLabel = formatShortFyLabel(financialYear).replace('-', '–');

  useEffect(() => {
    setProfileMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!profileMenuOpen) {
      return undefined;
    }

    const handleOutside = (event) => {
      if (
        profileMenuRef.current &&
        !profileMenuRef.current.contains(event.target)
      ) {
        setProfileMenuOpen(false);
      }
    };

    const handleKey = (event) => {
      if (event.key === 'Escape') {
        setProfileMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [profileMenuOpen]);

  const currentPageLabel = (() => {
    if (location.pathname.startsWith('/lms/')) {
      return 'Individual LM Dashboard';
    }
    const matched = NAV_ITEMS.find((item) =>
      item.end
        ? location.pathname === item.to
        : location.pathname.startsWith(item.to)
    );
    return matched ? matched.label : 'Dashboard';
  })();

  return (
    <div
      className={`app-shell ${sidebarCollapsed ? 'sidebar-collapsed' : ''}`}
    >
      {mobileMenuOpen && (
        <div
          className="sidebar-overlay"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        className={`sidebar ${mobileMenuOpen ? 'mobile-open' : ''}`}
        aria-label="Primary navigation"
      >
        <div className="sidebar-header">
          <div className="sidebar-brand">
            <span className="brand-mark">SB</span>
            {!sidebarCollapsed && (
              <div className="brand-text">
                <strong>Agency Portal</strong>
                <span>Performance Hub</span>
              </div>
            )}
          </div>
          <button
            type="button"
            className="mobile-close-btn"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close navigation"
          >
            <X size={20} />
          </button>
        </div>

        <nav className="sidebar-nav">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `nav-link ${isActive ? 'active' : ''}`
                }
                onClick={() => setMobileMenuOpen(false)}
                title={sidebarCollapsed ? item.label : undefined}
              >
                <Icon size={19} className="nav-icon" />
                {!sidebarCollapsed && <span>{item.label}</span>}
              </NavLink>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <button
            type="button"
            className="collapse-btn"
            onClick={() => setSidebarCollapsed((prev) => !prev)}
            aria-label={
              sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'
            }
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen size={18} />
            ) : (
              <>
                <PanelLeftClose size={18} />
                <span>Collapse</span>
              </>
            )}
          </button>
        </div>
      </aside>

      <div className="main-column">
        <header className="topbar">
          <div className="mobile-brand-bar">
            <div className="mobile-brand">
              <span className="brand-mark brand-mark-sm">SB</span>
              <strong>Agency Portal</strong>
            </div>

            <div className="mobile-top-actions">
              <CustomSelect
                id="mobile-fy-select"
                size="sm"
                value={financialYear}
                triggerLabel={shortFyLabel}
                options={fyOptions}
                onChange={onFinancialYearChange}
                ariaLabel="Financial Year"
                align="right"
                icon={Calendar}
                className="mobile-fy-select"
              />

              <div className="profile-menu-wrap" ref={profileMenuRef}>
                <button
                  type="button"
                  className="mobile-profile-btn"
                  aria-haspopup="menu"
                  aria-expanded={profileMenuOpen}
                  aria-label="Open account menu"
                  onClick={() => setProfileMenuOpen((prev) => !prev)}
                >
                  {user.avatar ? (
                    <img
                      src={user.avatar}
                      alt={user.name}
                      className="user-avatar"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div className="user-avatar-fallback" aria-hidden="true">
                      {(user.name || user.email || 'U')[0].toUpperCase()}
                    </div>
                  )}
                  <ChevronDown
                    size={14}
                    className={`custom-select-chevron ${profileMenuOpen ? 'rotated' : ''}`}
                    aria-hidden="true"
                  />
                </button>

                {profileMenuOpen && (
                  <div className="profile-dropdown" role="menu">
                    <div className="profile-dropdown-header">
                      <strong>{user.name}</strong>
                      <span>{user.email}</span>
                    </div>
                    <button
                      type="button"
                      role="menuitem"
                      className="profile-dropdown-item"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        onOpenChangePassword();
                      }}
                    >
                      <KeyRound size={15} />
                      <span>
                        {user.hasPassword ? 'Change Password' : 'Set Password'}
                      </span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      className="profile-dropdown-item danger"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        onLogout();
                      }}
                    >
                      <LogOut size={15} />
                      <span>Sign out</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="topbar-left">
            <button
              type="button"
              className="mobile-menu-btn"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
            >
              <Menu size={20} />
            </button>
            <h1 className="topbar-page-title">{currentPageLabel}</h1>
          </div>

          <div className="topbar-right">
            <div className="fy-picker-wrap">
              <CustomSelect
                id="global-fy-select"
                value={financialYear}
                options={fyOptions}
                onChange={onFinancialYearChange}
                ariaLabel="Financial Year"
                align="right"
                icon={Calendar}
                className="fy-custom-select"
              />
            </div>

            <div className="user-pill">
              {user.avatar ? (
                <img
                  src={user.avatar}
                  alt={user.name}
                  className="user-avatar"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="user-avatar-fallback" aria-hidden="true">
                  {(user.name || user.email || 'U')[0].toUpperCase()}
                </div>
              )}
              <div className="user-info">
                <span className="user-name">{user.name}</span>
                <span className="user-email">{user.email}</span>
              </div>
            </div>

            <button
              type="button"
              className="btn-secondary btn-logout"
              onClick={onOpenChangePassword}
              title={user.hasPassword ? 'Change password' : 'Set password'}
              aria-label={user.hasPassword ? 'Change password' : 'Set password'}
            >
              <KeyRound size={16} />
              <span className="logout-label">
                {user.hasPassword ? 'Password' : 'Set Password'}
              </span>
            </button>

            <button
              type="button"
              className="btn-secondary btn-logout"
              onClick={onLogout}
              title="Sign out"
            >
              <LogOut size={16} />
              <span className="logout-label">Sign out</span>
            </button>
          </div>
        </header>

        <main className="page-content">{children}</main>

        <nav className="mobile-bottom-nav no-print" aria-label="Mobile navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `mobile-bottom-link ${isActive ? 'active' : ''}`
                }
              >
                <Icon size={19} />
                <span>{item.mobileLabel}</span>
              </NavLink>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
