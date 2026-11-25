import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import api from '../api/client';
import type { Project } from '../types';
import { formatDate } from '../utils/format';

export const ProjectsPage: React.FC = () => {
  const [projects, setProjects] = useState<Project[] | null>(null);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [busy, setBusy] = useState(false);

  const load = async () => {
    try {
      const res = await api.get('/projects');
      setProjects(res.data.projects);
    } catch {
      toast.error('Could not load your projects.');
      setProjects([]);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.post('/projects', { name, description });
      setName('');
      setDescription('');
      setCreating(false);
      toast.success('Project created.');
      load();
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Could not create the project.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="page">
      <div className="page-head">
        <div>
          <h1>Your projects</h1>
          <p className="muted" style={{ marginTop: 6 }}>Each project holds the SOPs, and their flowcharts, for one piece of work.</p>
        </div>
        {!creating && (
          <button className="btn btn-primary" onClick={() => setCreating(true)}>New project</button>
        )}
      </div>

      {creating && (
        <form onSubmit={create} className="panel panel-pad" style={{ margin: '22px 0', maxWidth: 560 }}>
          <h3 style={{ marginBottom: 14 }}>New project</h3>
          <div style={{ marginBottom: 12 }}>
            <label className="label" htmlFor="pname">Name</label>
            <input id="pname" className="input" value={name} onChange={(e) => setName(e.target.value)} autoFocus required maxLength={150} />
          </div>
          <div style={{ marginBottom: 16 }}>
            <label className="label" htmlFor="pdesc">What is it for? <span className="muted" style={{ fontWeight: 400 }}>(optional)</span></label>
            <textarea id="pdesc" className="textarea" rows={2} value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn btn-primary" disabled={busy}>Create project</button>
            <button type="button" className="btn" onClick={() => setCreating(false)}>Cancel</button>
          </div>
        </form>
      )}

      {projects === null && <p className="muted" style={{ marginTop: 24 }}>Loading…</p>}

      {projects && projects.length === 0 && !creating && (
        <div style={{ padding: '56px 0', maxWidth: 460 }}>
          <h2 style={{ marginBottom: 8 }}>Nothing here yet</h2>
          <p className="muted" style={{ marginBottom: 18 }}>
            Start a project, then add an SOP to it by uploading a file or pasting the steps.
          </p>
          <button className="btn btn-primary" onClick={() => setCreating(true)}>Start your first project</button>
        </div>
      )}

      {projects && projects.length > 0 && (
        <div className="rows">
          {projects.map((p) => (
            <Link key={p.id} to={`/projects/${p.id}`} className="row">
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="head" style={{ fontSize: 19 }}>{p.name}</div>
                {p.description && <div className="muted small" style={{ marginTop: 2 }}>{p.description}</div>}
              </div>
              <div className="muted small" style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                <div>{p.sop_count} {p.sop_count === 1 ? 'SOP' : 'SOPs'}</div>
                <div className="tiny">Updated {formatDate(p.updated_at)}</div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </main>
  );
};
