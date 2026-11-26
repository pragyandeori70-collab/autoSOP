import React from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { homePath, useAuthStore } from '../../store/authStore';
import { useThemeStore } from '../../store/themeStore';
import { roleLabel } from '../../types';

export const AppLayout: React.FC = () => {
  const { user, logout } = useAuthStore();
  const { theme, toggleTheme } = useThemeStore();
  const navigate = useNavigate();

  if (!user) return null;

  const links =
    user.role === 'Admin'
      ? [
          { to: '/admin/users', text: 'Users' },
          { to: '/admin/settings', text: 'Settings' },
          { to: '/admin/audit', text: 'Audit log' },
          { to: '/profile', text: 'Profile' },
        ]
      : [
          { to: '/projects', text: 'Projects' },
          { to: '/profile', text: 'Profile' },
        ];

  const signOut = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div>
      <header className="topbar">
        <div className="topbar-inner">
          <Link to={homePath(user.role)} className="wordmark">
            Auto<i>SOP</i>
          </Link>
          <nav style={{ display: 'flex', gap: 24, flex: 1 }}>
            {links.map((l) => (
              <NavLink key={l.to} to={l.to} className={({ isActive }) => `navlink${isActive ? ' active' : ''}`}>
                {l.text}
              </NavLink>
            ))}
          </nav>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }} className="small">
            <Link to="/profile" style={{ textAlign: 'right', lineHeight: 1.25, color: 'inherit', textDecoration: 'none' }} title="Edit profile">
              <span style={{ display: 'block', fontWeight: 500 }}>{user.name}</span>
              <span className="muted tiny">{roleLabel(user.role)}</span>
            </Link>
            <button className="btn btn-small btn-quiet" onClick={toggleTheme}>
              {theme === 'dark' ? 'Light' : 'Dark'}
            </button>
            <button className="btn btn-small" onClick={signOut}>
              Sign out
            </button>
          </div>
        </div>
      </header>
      <Outlet />
    </div>
  );
};
