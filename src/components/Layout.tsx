import { Bell, ChevronDown, Home, LogOut, Menu, Users } from 'lucide-react';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { DEMO } from '../lib/config';
import { useRealtime } from '../lib/realtime';
import { useSite } from '../lib/site';
import AlertsDrawer from './AlertsPanel';
import Logo from './Logo';
import Toasts from './Toasts';

export default function Layout({ children }: { children: ReactNode }) {
  const { auth, logout } = useAuth();
  const { sites, site, setSiteId } = useSite();
  const { status, unread, markAllRead } = useRealtime();
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [mobileNav, setMobileNav] = useState(false);
  const location = useLocation();

  useEffect(() => setMobileNav(false), [location.pathname]);
  const closeAlerts = useCallback(() => setAlertsOpen(false), []);

  const initials = (auth?.email ?? '?').slice(0, 2).toUpperCase();

  return (
    <div className={`shell ${collapsed ? 'collapsed' : ''} ${mobileNav ? 'nav-open' : ''}`}>
      <aside className="sidebar">
        <div className="sidebar-brand">
          <Logo />
          <button
            className="icon-btn on-dark"
            onClick={() => (window.innerWidth < 860 ? setMobileNav(false) : setCollapsed((c) => !c))}
            aria-label="Toggle menu"
          >
            <Menu size={18} />
          </button>
        </div>
        <nav className="nav">
          <NavLink to="/" end className="nav-link" title="Overview">
            <Home size={18} /> <span>Overview</span>
          </NavLink>
          <NavLink to="/entries" className="nav-link" title="Crowd Entries">
            <Users size={18} /> <span>Crowd Entries</span>
          </NavLink>
        </nav>
        <div className="sidebar-foot">
          <div className={`conn conn-${status}`} title="Real-time connection">
            <span className="dot" />
            <span>{status === 'live' ? 'Live updates on' : status === 'connecting' ? 'Connecting…' : 'Live updates off'}</span>
          </div>
          {DEMO && <div className="demo-tag">Sample data</div>}
          <button className="nav-link logout" onClick={logout}>
            <LogOut size={18} /> <span>Logout</span>
          </button>
        </div>
      </aside>
      <div className="scrim" onClick={() => setMobileNav(false)} />

      <div className="main">
        <header className="topbar">
          <button className="icon-btn menu-btn" onClick={() => setMobileNav(true)} aria-label="Open menu">
            <Menu size={20} />
          </button>
          <span className="product">Crowd Solutions</span>
          <span className="divider" />
          {site && (
            <label className="site-select">
              <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true">
                <path fill="currentColor" d="M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7Zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5Z" />
              </svg>
              <select value={site.siteId} onChange={(e) => setSiteId(e.target.value)} aria-label="Select site">
                {sites.map((s) => (
                  <option key={s.siteId} value={s.siteId}>
                    {s.name}
                  </option>
                ))}
              </select>
              <ChevronDown size={15} />
            </label>
          )}
          <div className="topbar-actions">
            <button
              className="icon-btn bell"
              aria-label={`Alerts${unread ? `, ${unread} new` : ''}`}
              onClick={() => {
                setAlertsOpen(true);
                markAllRead();
              }}
            >
              <Bell size={19} />
              {unread > 0 && <span className="badge">{unread > 9 ? '9+' : unread}</span>}
            </button>
            <div className="avatar" title={auth?.email}>
              {initials}
            </div>
          </div>
        </header>
        <main className="content">{children}</main>
      </div>
      {alertsOpen && <AlertsDrawer onClose={closeAlerts} />}
      <Toasts />
    </div>
  );
}
