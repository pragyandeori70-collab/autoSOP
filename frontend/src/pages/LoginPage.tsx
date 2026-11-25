import React, { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import api from '../api/client';
import { homePath, useAuthStore } from '../store/authStore';
import { useThemeStore } from '../store/themeStore';

/** A small line drawing of the thing this tool produces. */
const Sketch: React.FC = () => (
  <svg viewBox="0 0 260 330" width="100%" style={{ maxWidth: 260 }} fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
    <rect x="75" y="8" width="110" height="34" rx="17" />
    <path d="M130 42 V70" markerEnd="url(#a)" />
    <rect x="50" y="72" width="160" height="46" rx="3" />
    <path d="M130 118 V146" />
    <path d="M130 148 L205 188 L130 228 L55 188 Z" />
    <path d="M55 188 H22 V268 H45" />
    <path d="M205 188 H238 V268 H215" />
    <rect x="48" y="252" width="164" height="38" rx="3" />
    <path d="M130 290 V306" />
    <rect x="75" y="306" width="110" height="20" rx="10" />
    <defs>
      <marker id="a" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto">
        <path d="M0,0 L10,5 L0,10 z" fill="currentColor" stroke="none" />
      </marker>
    </defs>
  </svg>
);

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { login } = useAuthStore();
  const { theme, toggleTheme } = useThemeStore();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await api.post('/auth/login', { email, password });
      login(res.data.access_token, res.data.refresh_token, res.data.user);
      toast.success(`Signed in as ${res.data.user.name}`);
      navigate(homePath(res.data.user.role));
    } catch (err: any) {
      setError(err.response?.data?.error || 'Could not reach the server.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <div style={{ display: 'flex', justifyContent: 'flex-end', padding: '14px 24px' }}>
        <button className="btn btn-small btn-quiet" onClick={toggleTheme}>
          {theme === 'dark' ? 'Light' : 'Dark'}
        </button>
      </div>

      <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '0 24px 60px', gap: 80, flexWrap: 'wrap' }}>
        <div style={{ width: 340, color: 'var(--muted)' }} className="hidden md:block">
          <p className="caps" style={{ marginBottom: 14 }}>SOP to flowchart</p>
          <h1 style={{ color: 'var(--ink)', marginBottom: 14 }}>Turn written procedures into diagrams you can check.</h1>
          <p style={{ marginBottom: 26 }}>
            Upload an SOP or paste its steps. AutoSOP draws the flowchart, points out gaps, and keeps every version of your edits.
          </p>
          <Sketch />
        </div>

        <form onSubmit={submit} style={{ width: 340 }}>
          <a href="/" className="wordmark" style={{ display: 'block', marginBottom: 6 }}>
            Auto<i>SOP</i>
          </a>
          <h2 style={{ marginBottom: 4 }}>Sign in</h2>
          <p className="muted small" style={{ marginBottom: 20 }}>
            Use the account an administrator set up for you.
          </p>

          {params.get('ended') && (
            <div className="notice notice-warn" style={{ marginBottom: 16 }}>
              You were signed out. Your session ended or your account was changed. Please sign in again.
            </div>
          )}
          {error && (
            <div className="notice notice-danger" style={{ marginBottom: 16 }} role="alert">
              {error}
            </div>
          )}

          <div style={{ marginBottom: 14 }}>
            <label className="label" htmlFor="email">Email</label>
            <input id="email" className="input" type="email" autoComplete="username" value={email}
              onChange={(e) => setEmail(e.target.value)} required autoFocus />
          </div>
          <div style={{ marginBottom: 22 }}>
            <label className="label" htmlFor="password">Password</label>
            <input id="password" className="input" type="password" autoComplete="current-password" value={password}
              onChange={(e) => setPassword(e.target.value)} required />
          </div>
          <button className="btn btn-primary" style={{ width: '100%', padding: '9px 14px' }} disabled={busy}>
            {busy ? 'Signing in…' : 'Sign in'}
          </button>
          <p className="muted tiny" style={{ marginTop: 18 }}>
            Forgotten your password? Ask an administrator to reset it.
          </p>
        </form>
      </div>
    </div>
  );
};
