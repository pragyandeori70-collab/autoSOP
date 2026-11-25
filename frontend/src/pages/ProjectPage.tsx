import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import api from '../api/client';
import type { Project, ProjectDocument } from '../types';
import { formatDate } from '../utils/format';

export const ProjectPage: React.FC = () => {
  const { projectId } = useParams();
  const navigate = useNavigate();
  const [project, setProject] = useState<Project | null>(null);
  const [documents, setDocuments] = useState<ProjectDocument[]>([]);
  const [missing, setMissing] = useState(false);

  const [mode, setMode] = useState<'paste' | 'file'>('paste');
  const [title, setTitle] = useState('');
  const [text, setText] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api
      .get(`/projects/${projectId}`)
      .then((res) => {
        setProject(res.data.project);
        setDocuments(res.data.documents);
      })
      .catch(() => setMissing(true));
  }, [projectId]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      let res;
      if (mode === 'file') {
        if (!file) {
          toast.error('Choose a file first.');
          return;
        }
        const form = new FormData();
        form.append('file', file);
        if (title.trim()) form.append('title', title.trim());
        res = await api.post(`/projects/${projectId}/documents`, form);
      } else {
        res = await api.post(`/projects/${projectId}/documents`, { title, raw_text: text });
      }
      toast.success('Flowchart drawn.');
      navigate(`/flowchart/${res.data.workflow_id}`);
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Could not add the SOP.');
    } finally {
      setBusy(false);
    }
  };

  if (missing) {
    return (
      <main className="page">
        <h1>Project not found</h1>
        <p className="muted" style={{ margin: '8px 0 16px' }}>It may not exist, or it belongs to someone else.</p>
        <Link to="/projects" className="btn">Back to projects</Link>
      </main>
    );
  }
  if (!project) return <main className="page"><p className="muted">Loading…</p></main>;

  return (
    <main className="page">
      <div className="page-head">
        <div>
          <div className="crumbs"><Link to="/projects">Projects</Link> / {project.name}</div>
          <h1>{project.name}</h1>
          {project.description && <p className="muted" style={{ marginTop: 6 }}>{project.description}</p>}
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 420px)', gap: 48, marginTop: 26 }} className="project-grid">
        <section>
          <h2 style={{ marginBottom: 6 }}>SOPs in this project</h2>
          {documents.length === 0 ? (
            <p className="muted" style={{ marginTop: 10 }}>
              No SOPs yet. Add one on the right and its flowchart will be drawn for you.
            </p>
          ) : (
            <div className="rows" style={{ marginTop: 8 }}>
              {documents.map((d) => (
                <Link key={d.id} to={d.workflow ? `/flowchart/${d.workflow.id}` : '#'} className="row">
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="head" style={{ fontSize: 18 }}>{d.title}</div>
                    <div className="muted small">
                      {d.source_file ? `File: ${d.source_file}` : 'Pasted text'} · added {formatDate(d.created_at)}
                    </div>
                  </div>
                  {d.workflow && (
                    <div style={{ textAlign: 'right' }}>
                      {d.workflow.errors > 0 ? (
                        <span className="chip chip-danger">{d.workflow.errors} {d.workflow.errors === 1 ? 'error' : 'errors'}</span>
                      ) : d.workflow.warnings > 0 ? (
                        <span className="chip chip-warn">{d.workflow.warnings} to review</span>
                      ) : (
                        <span className="chip chip-ok">No open problems</span>
                      )}
                      <div className="muted tiny" style={{ marginTop: 4 }}>Version {d.workflow.version}</div>
                    </div>
                  )}
                </Link>
              ))}
            </div>
          )}
        </section>

        <form onSubmit={submit}>
          <h2 style={{ marginBottom: 12 }}>Add an SOP</h2>
          <div className="tabs" role="tablist" style={{ marginBottom: 16 }}>
            <button type="button" role="tab" className="tab" aria-selected={mode === 'paste'} onClick={() => setMode('paste')}>Paste text</button>
            <button type="button" role="tab" className="tab" aria-selected={mode === 'file'} onClick={() => setMode('file')}>Upload a file</button>
          </div>

          <div style={{ marginBottom: 14 }}>
            <label className="label" htmlFor="title">Title {mode === 'file' && <span className="muted" style={{ fontWeight: 400 }}>(optional, defaults to the file name)</span>}</label>
            <input id="title" className="input" value={title} onChange={(e) => setTitle(e.target.value)} required={mode === 'paste'} maxLength={200} />
          </div>

          {mode === 'paste' ? (
            <div style={{ marginBottom: 16 }}>
              <label className="label" htmlFor="text">The steps</label>
              <textarea id="text" className="textarea" rows={11} value={text} onChange={(e) => setText(e.target.value)} required
                placeholder={'1. The employee submits the request form.\n2. If the amount is above 5,000, the manager approves it.\n3. Finance records the payment.'} />
              <p className="hint">Write who does what. Words like “if” and “otherwise” become decisions.</p>
            </div>
          ) : (
            <div style={{ marginBottom: 16 }}>
              <label className="label" htmlFor="file">File</label>
              <input id="file" className="input" type="file" accept=".pdf,.docx,.txt" onChange={(e) => setFile(e.target.files?.[0] || null)} />
              <p className="hint">PDF, Word (.docx) or plain text.</p>
            </div>
          )}

          <button className="btn btn-primary" disabled={busy}>{busy ? 'Drawing…' : 'Draw the flowchart'}</button>
        </form>
      </div>
      <style>{`@media (max-width: 860px) { .project-grid { grid-template-columns: 1fr !important; } }`}</style>
    </main>
  );
};
