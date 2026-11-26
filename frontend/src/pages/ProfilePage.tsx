import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import api from '../api/client';
import { useAuthStore } from '../store/authStore';
import { roleLabel } from '../types';
import { formatDateTime } from '../utils/format';

export const ProfilePage: React.FC = () => {
  const { user, updateUser } = useAuthStore();

  const [name, setName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (user) {
      setName(user.name);
      setEmail(user.email);
    }
  }, [user]);

  if (!user) return null;

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await api.put('/auth/profile', { name, email });
      updateUser(res.data.user);
      toast.success('Profile updated.');
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Could not update your profile.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="page">
      <div className="page-head">
        <div>
          <h1>Your profile</h1>
          <p className="muted" style={{ marginTop: 6 }}>
            View your account details or update your name and email address.
          </p>
        </div>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 320px) minmax(0, 520px)',
          gap: 36,
          marginTop: 24,
        }}
        className="profile-grid"
      >
        <section className="panel panel-pad" style={{ alignSelf: 'start' }}>
          <p className="caps" style={{ marginBottom: 8 }}>Account summary</p>
          <h2 style={{ marginBottom: 4 }}>{user.name}</h2>
          <p className="muted small" style={{ marginBottom: 16 }}>{user.email}</p>

          <div style={{ borderTop: '1px solid var(--line)', paddingTop: 12 }} className="small">
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0' }}>
              <span className="muted">Role</span>
              <span className="chip chip-accent">{roleLabel(user.role)}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0' }}>
              <span className="muted">Status</span>
              <span className="chip chip-ok">Active</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0' }}>
              <span className="muted">Last sign-in</span>
              <span>{formatDateTime(user.last_login)}</span>
            </div>
          </div>
        </section>

        <form onSubmit={save} className="panel panel-pad">
          <h2 style={{ marginBottom: 16 }}>Edit profile</h2>

          <div style={{ marginBottom: 16 }}>
            <label className="label" htmlFor="pf-name">Full name</label>
            <input
              id="pf-name"
              className="input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              maxLength={120}
            />
          </div>

          <div style={{ marginBottom: 22 }}>
            <label className="label" htmlFor="pf-email">Email address</label>
            <input
              id="pf-email"
              className="input"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              maxLength={120}
            />
          </div>

          <button className="btn btn-primary" disabled={busy}>
            {busy ? 'Saving…' : 'Save profile'}
          </button>
        </form>
      </div>
      <style>{`@media (max-width: 820px) { .profile-grid { grid-template-columns: 1fr !important; } }`}</style>
    </main>
  );
};
