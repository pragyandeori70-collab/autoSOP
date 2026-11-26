import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import api from '../api/client';
import { Modal } from '../components/ui/Modal';
import { useAuthStore } from '../store/authStore';
import { roleLabel, type User, type UserRole } from '../types';
import { formatDateTime, makePassword } from '../utils/format';

export const AdminUsersPage: React.FC = () => {
  const { user: currentUser } = useAuthStore();
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);

  // Create user modal
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState(makePassword);
  const [role, setRole] = useState<UserRole>('User');
  const [busy, setBusy] = useState(false);

  // Reset password modal
  const [resetTarget, setResetTarget] = useState<User | null>(null);
  const [newPassword, setNewPassword] = useState('');

  const load = async () => {
    try {
      setLoading(true);
      const res = await api.get('/admin/users');
      setUsers(res.data.users || []);
    } catch {
      toast.error('Could not load users.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.post('/admin/users', { name, email, password, role });
      toast.success(`Account created for ${name}.`);
      setCreating(false);
      setName('');
      setEmail('');
      setPassword(makePassword());
      setRole('User');
      load();
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Could not create user.');
    } finally {
      setBusy(false);
    }
  };

  const handleRoleChange = async (u: User, nextRole: UserRole) => {
    if (u.role === nextRole) return;
    try {
      await api.put(`/admin/users/${u.id}`, { role: nextRole });
      toast.success(`${u.name} is now ${roleLabel(nextRole)}. Applies on their next request.`);
      load();
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Could not change role.');
    }
  };

  const handleDeactivate = async (u: User) => {
    if (!window.confirm(`Deactivate ${u.name} (${u.email})? They will be signed out immediately.`)) return;
    try {
      await api.post(`/admin/users/${u.id}/deactivate`);
      toast.success(`${u.name} deactivated and signed out.`);
      load();
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Could not deactivate account.');
    }
  };

  const handleDelete = async (u: User) => {
    if (!window.confirm(`Permanently delete ${u.name} (${u.email})? This cannot be undone.`)) return;
    try {
      await api.delete(`/admin/users/${u.id}`);
      toast.success(`Deleted ${u.name}.`);
      load();
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Could not delete account.');
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget) return;
    setBusy(true);
    try {
      await api.post(`/admin/users/${resetTarget.id}/reset-password`, { password: newPassword });
      toast.success(`Password reset for ${resetTarget.name}.`);
      setResetTarget(null);
      setNewPassword('');
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Could not reset password.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="page">
      <div className="page-head">
        <div>
          <h1>Users</h1>
          <p className="muted" style={{ marginTop: 6 }}>
            Create accounts, change roles, reset passwords, or deactivate access. Administrators cannot view anyone’s SOPs or flowcharts.
          </p>
        </div>
        <button
          className="btn btn-primary"
          onClick={() => {
            setPassword(makePassword());
            setCreating(true);
          }}
        >
          New user
        </button>
      </div>

      {loading ? (
        <p className="muted" style={{ marginTop: 24 }}>Loading users…</p>
      ) : (
        <div className="panel" style={{ marginTop: 20, overflowX: 'auto' }}>
          <table className="table">
            <thead>
              <tr>
                <th>Name & email</th>
                <th>Role</th>
                <th>Status</th>
                <th>Last sign-in</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => {
                const isSelf = u.id === currentUser?.id;
                return (
                  <tr key={u.id}>
                    <td>
                      <div style={{ fontWeight: 500 }}>
                        {u.name} {isSelf && <span className="chip chip-accent" style={{ marginLeft: 6 }}>You</span>}
                      </div>
                      <div className="muted small">{u.email}</div>
                    </td>
                    <td style={{ width: 190 }}>
                      <select
                        className="select"
                        value={u.role}
                        disabled={isSelf || !u.is_active}
                        title={isSelf ? 'You cannot remove your own Administrator role' : 'Change role'}
                        onChange={(e) => handleRoleChange(u, e.target.value as UserRole)}
                      >
                        <option value="User">General user</option>
                        <option value="Admin">Administrator</option>
                      </select>
                    </td>
                    <td>
                      {u.is_active ? (
                        <span className="chip chip-ok">Active</span>
                      ) : (
                        <span className="chip chip-danger">Deactivated</span>
                      )}
                    </td>
                    <td className="muted small">{formatDateTime(u.last_login)}</td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', gap: 8 }}>
                        <button
                          className="btn btn-small"
                          onClick={() => {
                            setResetTarget(u);
                            setNewPassword(makePassword());
                          }}
                        >
                          Reset password
                        </button>
                        {u.is_active && !isSelf && (
                          <button className="btn btn-small" onClick={() => handleDeactivate(u)}>
                            Deactivate
                          </button>
                        )}
                        {!isSelf && (
                          <button className="btn btn-small btn-danger" onClick={() => handleDelete(u)}>
                            Delete
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {creating && (
        <Modal title="Create user" onClose={() => setCreating(false)}>
          <form onSubmit={handleCreate}>
            <div style={{ marginBottom: 12 }}>
              <label className="label" htmlFor="uname">Full name</label>
              <input id="uname" className="input" value={name} onChange={(e) => setName(e.target.value)} required autoFocus />
            </div>
            <div style={{ marginBottom: 12 }}>
              <label className="label" htmlFor="uemail">Email address</label>
              <input id="uemail" className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </div>
            <div style={{ marginBottom: 12 }}>
              <label className="label" htmlFor="urole">Role</label>
              <select id="urole" className="select" value={role} onChange={(e) => setRole(e.target.value as UserRole)}>
                <option value="User">General user</option>
                <option value="Admin">Administrator</option>
              </select>
            </div>
            <div style={{ marginBottom: 18 }}>
              <label className="label" htmlFor="upass">Initial password (at least 8 characters)</label>
              <div style={{ display: 'flex', gap: 8 }}>
                <input id="upass" className="input" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} />
                <button type="button" className="btn btn-small" onClick={() => setPassword(makePassword())}>
                  Generate
                </button>
              </div>
              <p className="hint">Copy this password and share it with the user.</p>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" className="btn" onClick={() => setCreating(false)}>Cancel</button>
              <button className="btn btn-primary" disabled={busy}>{busy ? 'Creating…' : 'Create user'}</button>
            </div>
          </form>
        </Modal>
      )}

      {resetTarget && (
        <Modal title={`Reset password for ${resetTarget.name}`} onClose={() => setResetTarget(null)}>
          <form onSubmit={handleResetPassword}>
            <p className="muted small" style={{ marginBottom: 14 }}>
              Account: <strong>{resetTarget.email}</strong>
            </p>
            <div style={{ marginBottom: 18 }}>
              <label className="label" htmlFor="rpass">New password (at least 8 characters)</label>
              <div style={{ display: 'flex', gap: 8 }}>
                <input id="rpass" className="input" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required minLength={8} autoFocus />
                <button type="button" className="btn btn-small" onClick={() => setNewPassword(makePassword())}>
                  Generate
                </button>
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" className="btn" onClick={() => setResetTarget(null)}>Cancel</button>
              <button className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save new password'}</button>
            </div>
          </form>
        </Modal>
      )}
    </main>
  );
};
