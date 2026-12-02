import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import '../styles/Dashboard.css';

const customerMenu = [
  ['overview', 'Overview', 'grid-1x2'],
  ['find', 'Find Workers', 'search'],
  ['bookings', 'My Bookings', 'calendar2-check'],
  ['notifications', 'Notifications', 'bell'],
  ['profile', 'My Profile', 'person-circle'],
];

const workerMenu = [
  ['overview', 'Overview', 'grid-1x2'],
  ['requests', 'Booking Requests', 'calendar2-check'],
  ['earnings', 'Daily & Total Earnings', 'wallet2'],
  ['services', 'My Services', 'tools'],
  ['reviews', 'My Reviews', 'star'],
  ['availability', 'Availability', 'clock-history'],
  ['notifications', 'Notifications', 'bell'],
  ['profile', 'My Profile', 'person-circle'],
];

const adminMenu = [
  ['overview', 'Overview', 'grid-1x2'],
  ['workers', 'Worker Verification', 'person-check'],
  ['users', 'User Management', 'people'],
  ['bookings', 'Bookings', 'calendar-check'],
  ['services', 'Service Categories', 'tools'],
  ['complaints', 'Complaints', 'exclamation-octagon'],
  ['reviews', 'Reviews', 'star'],
];

const ROLE_META = {
  CUSTOMER: {
    themeClass: 'wd-theme-customer',
    roleLabel: 'CUSTOMER PORTAL',
    roleIcon: 'house-heart-fill',
    logoIcon: 'house-check-fill',
    tagline: 'Home & Repair Services',
    taglineIcon: 'house-door',
    avatarGradient: 'linear-gradient(135deg, #0284c7, #06b6d4)',
  },
  WORKER: {
    themeClass: 'wd-theme-worker',
    roleLabel: 'FIELD PRO WORKSTATION',
    roleIcon: 'tools',
    logoIcon: 'wrench-adjustable-circle-fill',
    tagline: 'Field Operations & Dispatch',
    taglineIcon: 'broadcast',
    avatarGradient: 'linear-gradient(135deg, #059669, #10b981)',
  },
  ADMIN: {
    themeClass: 'wd-theme-admin',
    roleLabel: 'SYSTEM CONTROL CENTER',
    roleIcon: 'shield-lock-fill',
    logoIcon: 'shield-shaded',
    tagline: 'Governance & Security Console',
    taglineIcon: 'cpu',
    avatarGradient: 'linear-gradient(135deg, #4f46e5, #7c3aed)',
  },
};

export default function DashboardLayout({
  role = 'CUSTOMER',
  activePage = 'overview',
  onPageChange = () => {},
  children,
}) {
  const [open, setOpen] = useState(false);
  const { user, logout } = useAuth();
  const isWorker = role === 'WORKER';
  const isAdmin = role === 'ADMIN';
  const meta = ROLE_META[role] || ROLE_META.CUSTOMER;
  const items = isAdmin ? adminMenu : isWorker ? workerMenu : customerMenu;
  const name =
    [user?.first_name, user?.last_name].filter(Boolean).join(' ') ||
    user?.email ||
    'Account';

  return (
    <div className={`wd-app ${meta.themeClass}`}>
      {open && (
        <button
          className="wd-overlay"
          aria-label="Close menu"
          onClick={() => setOpen(false)}
        />
      )}
      <aside className={`wd-sidebar ${open ? 'open' : ''}`}>
        <Link to="/" className="wd-logo">
          <span className="wd-logo-icon">
            <i className={`bi bi-${meta.logoIcon}`} />
          </span>
          <span>
            Work<span>Mate</span>
          </span>
        </Link>
        <div className="wd-role-label">
          <i className={`bi bi-${meta.roleIcon}`} /> {meta.roleLabel}
        </div>
        <div className="wd-menu-heading">WORKSPACE</div>
        <nav className="wd-menu">
          {items.map(([id, label, icon]) => (
            <button
              key={id}
              className={`wd-menu-link ${activePage === id ? 'active' : ''}`}
              onClick={() => {
                onPageChange(id);
                setOpen(false);
              }}
            >
              <i className={`bi bi-${icon}`} />
              <span>{label}</span>
              {activePage === id && (
                <i className="bi bi-chevron-right wd-menu-arrow" />
              )}
            </button>
          ))}
        </nav>
        <div className="wd-sidebar-bottom">
          <Link to="/" className="wd-menu-link">
            <i className="bi bi-house" />
            <span>Website</span>
          </Link>
          <button className="wd-menu-link" onClick={logout}>
            <i className="bi bi-box-arrow-right" />
            <span>Logout</span>
          </button>
        </div>
      </aside>
      <main className="wd-main">
        <header className="wd-topbar">
          <div className="wd-topbar-left">
            <button
              className="wd-mobile-toggle"
              onClick={() => setOpen(true)}
              aria-label="Open menu"
            >
              <i className="bi bi-list" />
            </button>
            <div className="wd-breadcrumb">
              <span>Dashboard</span>
              <i className="bi bi-chevron-right" />
              <strong>
                {items.find((x) => x[0] === activePage)?.[1] || 'Overview'}
              </strong>
            </div>
            <div className="wd-role-pill">
              {isWorker && <span className="wd-live-dot" />}
              <i className={`bi bi-${meta.taglineIcon}`} />
              <span>{meta.tagline}</span>
            </div>
          </div>
          <div className="wd-topbar-right">
            <span className="wd-user-name">{name}</span>
            <div
              className="wd-avatar"
              style={{ background: meta.avatarGradient }}
            >
              {name.charAt(0).toUpperCase()}
            </div>
          </div>
        </header>
        <section className="wd-content">{children}</section>
        <footer className="wd-footer">
          WorkMate · Local services, made simpler
        </footer>
      </main>
    </div>
  );
}
