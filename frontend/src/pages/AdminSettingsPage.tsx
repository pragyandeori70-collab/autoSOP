import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import api from '../api/client';
import type { SystemSettings } from '../types';

const LLM_LABELS: Record<string, string> = {
  none: 'Rule-based parser only (no external LLM)',
  gemini: 'Google Gemini API',
  openai: 'OpenAI GPT API',
  local: 'Local LLM (Ollama / On-premise)',
};

export const AdminSettingsPage: React.FC = () => {
  const [settings, setSettings] = useState<SystemSettings | null>(null);
  const [services, setServices] = useState<string[]>(['none', 'gemini', 'openai', 'local']);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api
      .get('/admin/settings')
      .then((res) => {
        setSettings(res.data.settings);
        if (res.data.llm_services) setServices(res.data.llm_services);
      })
      .catch(() => toast.error('Could not load system settings.'));
  }, []);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    setBusy(true);
    try {
      const res = await api.put('/admin/settings', settings);
      setSettings(res.data.settings);
      toast.success('System settings saved and logged.');
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Could not save settings.');
    } finally {
      setBusy(false);
    }
  };

  if (!settings) {
    return (
      <main className="page">
        <p className="muted">Loading settings…</p>
      </main>
    );
  }

  return (
    <main className="page">
      <div className="page-head">
        <div>
          <h1>System settings</h1>
          <p className="muted" style={{ marginTop: 6 }}>
            Limits and parser configuration for all users. Every change is recorded in the audit log.
          </p>
        </div>
      </div>

      <form onSubmit={save} className="panel panel-pad" style={{ maxWidth: 560, marginTop: 22 }}>
        <div style={{ marginBottom: 18 }}>
          <label className="label" htmlFor="upload_limit">Upload size limit (MB)</label>
          <input
            id="upload_limit"
            className="input"
            type="number"
            min={1}
            max={100}
            step={1}
            value={settings.upload_size_limit_mb}
            onChange={(e) => setSettings({ ...settings, upload_size_limit_mb: Number(e.target.value) })}
            required
          />
          <p className="hint">Maximum size of an uploaded SOP file (1 to 100 MB).</p>
        </div>

        <div style={{ marginBottom: 18 }}>
          <label className="label" htmlFor="timeout">Session timeout (minutes)</label>
          <input
            id="timeout"
            className="input"
            type="number"
            min={5}
            max={1440}
            step={5}
            value={settings.session_timeout_minutes}
            onChange={(e) => setSettings({ ...settings, session_timeout_minutes: Number(e.target.value) })}
            required
          />
          <p className="hint">How long a sign-in token stays valid before the user must sign in again (5 to 1440 minutes).</p>
        </div>

        <div style={{ marginBottom: 18 }}>
          <label className="label" htmlFor="llm">LLM service</label>
          <select
            id="llm"
            className="select"
            value={settings.llm_service}
            onChange={(e) => setSettings({ ...settings, llm_service: e.target.value })}
          >
            {services.map((s) => (
              <option key={s} value={s}>
                {LLM_LABELS[s] || s}
              </option>
            ))}
          </select>
          <p className="hint">Language model service used to assist with reading SOP sentences.</p>
        </div>

        <div style={{ marginBottom: 22 }}>
          <label className="label" htmlFor="conf">
            Confidence limit ({Math.round(settings.confidence_threshold * 100)}%)
          </label>
          <input
            id="conf"
            className="input"
            type="number"
            min={0}
            max={1}
            step={0.05}
            value={settings.confidence_threshold}
            onChange={(e) => setSettings({ ...settings, confidence_threshold: Number(e.target.value) })}
            required
          />
          <p className="hint">
            Between 0.00 and 1.00. Any step extracted with confidence below this limit is flagged as a warning for the user to review.
          </p>
        </div>

        <button className="btn btn-primary" disabled={busy}>
          {busy ? 'Saving…' : 'Save settings'}
        </button>
      </form>
    </main>
  );
};
