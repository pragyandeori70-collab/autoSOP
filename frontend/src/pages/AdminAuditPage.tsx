import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import api from '../api/client';
import type { AuditEntry } from '../types';
import { formatDateTime } from '../utils/format';

const EVENT_LABELS: Record<string, string> = {
  LOGIN: 'Sign-in',
  LOGOUT: 'Sign-out',
  UPLOAD: 'SOP upload',
  EXPORT: 'Flowchart export',
  ROLE_CHANGE: 'Role change',
  SETTING_CHANGE: 'Setting change',
  USER_CREATE: 'User created',
  USER_DEACTIVATE: 'User deactivated',
  USER_DELETE: 'User deleted',
  PASSWORD_RESET: 'Password reset',
};

export const AdminAuditPage: React.FC = () => {
  const [logs, setLogs] = useState<AuditEntry[]>([]);
  const [events, setEvents] = useState<string[]>([]);
  const [action, setAction] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    api
      .get('/admin/audit-logs', { params: { action, per_page: 100 } })
      .then((res) => {
        setLogs(res.data.logs || []);
        if (res.data.events) setEvents(res.data.events);
      })
      .catch(() => toast.error('Could not load the audit log.'))
      .finally(() => setLoading(false));
  }, [action]);

  return (
    <main className="page">
      <div className="page-head">
        <div>
          <h1>Audit log</h1>
          <p className="muted" style={{ marginTop: 6 }}>
            Record of sign-ins, SOP uploads, role changes, setting changes and exports, with date and user.
          </p>
        </div>

        <div style={{ minWidth: 210 }}>
          <label className="label" htmlFor="filter">Event type</label>
          <select id="filter" className="select" value={action} onChange={(e) => setAction(e.target.value)}>
            <option value="">All events</option>
            {events.map((ev) => (
              <option key={ev} value={ev}>
                {EVENT_LABELS[ev] || ev}
              </option>
            ))}
          </select>
        </div>
      </div>

      {loading ? (
        <p className="muted" style={{ marginTop: 24 }}>Loading entries…</p>
      ) : logs.length === 0 ? (
        <p className="muted" style={{ marginTop: 24 }}>No matching events recorded yet.</p>
      ) : (
        <div className="panel" style={{ marginTop: 20, overflowX: 'auto' }}>
          <table className="table">
            <thead>
              <tr>
                <th>Date & time</th>
                <th>User</th>
                <th>Event</th>
                <th>Details</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((l) => (
                <tr key={l.id}>
                  <td className="muted small" style={{ whiteSpace: 'nowrap' }}>
                    {formatDateTime(l.created_at)}
                  </td>
                  <td>
                    <div style={{ fontWeight: 500 }}>{l.user_name}</div>
                  </td>
                  <td style={{ whiteSpace: 'nowrap' }}>
                    <span className="chip">{EVENT_LABELS[l.action] || l.action}</span>
                  </td>
                  <td className="small">{l.details || l.target || '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
};
