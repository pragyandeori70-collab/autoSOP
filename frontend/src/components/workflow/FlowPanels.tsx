import React, { useEffect, useState } from 'react';
import type { Decision, FlowEdge, FlowNode, HistoryItem, Issue, Scenario } from '../../types';
import { formatDateTime } from '../../utils/format';

/* ─────────────────────────── Details (box or arrow) ─────────────────────────── */
interface DetailsProps {
  node: FlowNode | null;
  edge: FlowEdge | null;
  nodes: FlowNode[];
  readOnly: boolean;
  busy: boolean;
  nextVersion: number;
  onSaveNode: (id: string, fields: { label: string; role: string; condition: string }) => void;
  onDeleteNode: (id: string) => void;
  onSaveEdge: (id: string, label: string) => void;
  onDeleteEdge: (id: string) => void;
}

export const DetailsPanel: React.FC<DetailsProps> = ({
  node, edge, nodes, readOnly, busy, nextVersion, onSaveNode, onDeleteNode, onSaveEdge, onDeleteEdge,
}) => {
  const [label, setLabel] = useState('');
  const [role, setRole] = useState('');
  const [condition, setCondition] = useState('');
  const [arrowLabel, setArrowLabel] = useState('');

  useEffect(() => {
    setLabel(node?.label ?? '');
    setRole(node?.role ?? '');
    setCondition(node?.condition ?? '');
  }, [node?.id, node?.label, node?.role, node?.condition]);
  useEffect(() => setArrowLabel(edge?.label ?? ''), [edge?.id, edge?.label]);

  if (!node && !edge) {
    return (
      <div className="muted small" style={{ lineHeight: 1.7 }}>
        <p style={{ marginBottom: 10 }}><strong style={{ color: 'var(--ink)' }}>Click a box</strong> to see the sentence it came from and to edit it.</p>
        <p style={{ marginBottom: 10 }}><strong style={{ color: 'var(--ink)' }}>Click an arrow</strong> to change its condition.</p>
        <p><strong style={{ color: 'var(--ink)' }}>To draw an arrow,</strong> drag from the dot under one box to the dot on top of another.</p>
      </div>
    );
  }

  if (edge) {
    const from = nodes.find((n) => n.id === edge.source)?.label ?? '?';
    const to = nodes.find((n) => n.id === edge.target)?.label ?? '?';
    return (
      <form onSubmit={(e) => { e.preventDefault(); onSaveArrow(); }}>
        <p className="caps" style={{ marginBottom: 6 }}>Arrow</p>
        <p style={{ marginBottom: 16 }}>“{from}” <span className="muted">→</span> “{to}”</p>
        <label className="label" htmlFor="alabel">Condition on this arrow</label>
        <input id="alabel" className="input" value={arrowLabel} onChange={(e) => setArrowLabel(e.target.value)} disabled={readOnly} placeholder="For example: Yes, No, Approved" />
        <p className="hint">Leave empty for a plain “next step” arrow.</p>
        {!readOnly && (
          <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
            <button className="btn btn-primary" disabled={busy || arrowLabel.trim() === (edge.label || '')}>Save</button>
            <button type="button" className="btn btn-danger" disabled={busy} onClick={() => onDeleteEdge(edge.id)}>Delete arrow</button>
          </div>
        )}
        {!readOnly && <p className="hint">Saving makes version {nextVersion}.</p>}
      </form>
    );
  }

  function onSaveArrow() {
    if (edge) onSaveEdge(edge.id, arrowLabel);
  }

  const n = node as FlowNode;
  const kindText = { start: 'Start', end: 'End', activity: 'Step', decision: 'Decision' }[n.type];
  const dirty = label.trim() !== n.label || role.trim() !== (n.role || '') || condition.trim() !== (n.condition || '');

  return (
    <form onSubmit={(e) => { e.preventDefault(); onSaveNode(n.id, { label, role, condition }); }}>
      <p className="caps" style={{ marginBottom: 10 }}>{kindText} box</p>

      <p className="label">From the SOP</p>
      {n.source_sentence ? (
        <div className="sentence" style={{ marginBottom: 18 }}>“{n.source_sentence}”</div>
      ) : (
        <p className="muted small" style={{ marginBottom: 18 }}>
          {n.type === 'start' || n.type === 'end' ? 'Start and End boxes are not taken from a sentence.' : 'This box was added by hand, so no sentence sits behind it.'}
        </p>
      )}

      <div style={{ marginBottom: 12 }}>
        <label className="label" htmlFor="nlabel">Text in the box</label>
        <textarea id="nlabel" className="textarea" rows={2} value={label} onChange={(e) => setLabel(e.target.value)} disabled={readOnly} maxLength={200} />
      </div>
      {n.type === 'activity' && (
        <div style={{ marginBottom: 12 }}>
          <label className="label" htmlFor="nrole">Who does it</label>
          <input id="nrole" className="input" value={role} onChange={(e) => setRole(e.target.value)} disabled={readOnly} placeholder="For example: Employee, HR" />
        </div>
      )}
      {(n.type === 'decision' || n.type === 'activity') && (
        <div style={{ marginBottom: 12 }}>
          <label className="label" htmlFor="ncond">{n.type === 'decision' ? 'The condition being tested' : 'Condition (optional)'}</label>
          <input id="ncond" className="input" value={condition} onChange={(e) => setCondition(e.target.value)} disabled={readOnly} />
        </div>
      )}

      {!readOnly && (
        <>
          <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
            <button className="btn btn-primary" disabled={busy || !dirty || !label.trim()}>Save changes</button>
            <button type="button" className="btn btn-danger" disabled={busy} onClick={() => onDeleteNode(n.id)}>Delete box</button>
          </div>
          <p className="hint">Saving makes version {nextVersion}. Deleting a box also removes the arrows on it.</p>
        </>
      )}
    </form>
  );
};

/* ─────────────────────────── Problems ─────────────────────────── */
interface ProblemsProps {
  issues: Issue[];
  readOnly: boolean;
  busy: boolean;
  onDecide: (issue: Issue, decision: Decision | null) => void;
  onShow: (nodeId: string) => void;
}

const DECISION_LABELS: { value: Decision; text: string; help: string }[] = [
  { value: 'fixed', text: 'Fixed', help: 'I changed the flowchart to deal with this' },
  { value: 'kept', text: 'Keep', help: 'Leave it as it is, on purpose' },
  { value: 'rejected', text: 'Reject', help: 'This warning is wrong' },
];

export const ProblemsPanel: React.FC<ProblemsProps> = ({ issues, readOnly, busy, onDecide, onShow }) => {
  const errors = issues.filter((i) => i.level === 'Error');
  const warnings = issues.filter((i) => i.level === 'Warning');
  const notes = issues.filter((i) => i.level === 'Info');

  if (issues.length === 0) {
    return <div className="notice notice-ok">No problems found. This flowchart passes every check.</div>;
  }

  const ShowLink = ({ issue }: { issue: Issue }) =>
    issue.node_id ? (
      <button type="button" className="btn btn-small btn-quiet" style={{ padding: '0 4px' }} onClick={() => onShow(issue.node_id as string)}>
        Show the box
      </button>
    ) : null;

  return (
    <div>
      {errors.length > 0 && (
        <section style={{ marginBottom: 22 }}>
          <p className="caps" style={{ color: 'var(--danger)', marginBottom: 4 }}>Errors ({errors.length}) · must be fixed</p>
          <p className="hint" style={{ marginTop: 0, marginBottom: 8 }}>You cannot export until these are gone. Edit the flowchart to fix them.</p>
          {errors.map((i) => (
            <div key={i.id} style={{ padding: '10px 0', borderTop: '1px solid var(--line)' }}>
              <div className="small">{i.message}</div>
              <div className="muted tiny">{i.rule_code} <ShowLink issue={i} /></div>
            </div>
          ))}
        </section>
      )}

      {warnings.length > 0 && (
        <section style={{ marginBottom: 22 }}>
          <p className="caps" style={{ color: 'var(--warn)', marginBottom: 4 }}>
            Warnings ({warnings.filter((w) => !w.decision).length} open of {warnings.length})
          </p>
          <p className="hint" style={{ marginTop: 0, marginBottom: 8 }}>
            For each one choose: <strong>Fixed</strong> (you changed the flowchart), <strong>Keep</strong> (leave it on purpose) or <strong>Reject</strong> (the warning is wrong).
          </p>
          {warnings.map((i) => (
            <div key={i.id} style={{ padding: '10px 0', borderTop: '1px solid var(--line)', opacity: i.decision ? 0.8 : 1 }}>
              <div className="small">{i.message}</div>
              <div className="muted tiny" style={{ marginBottom: 6 }}>{i.rule_code} <ShowLink issue={i} /></div>
              {!readOnly && (
                <div className="segmented" role="group" aria-label="What to do about this warning">
                  {DECISION_LABELS.map((d) => (
                    <button key={d.value} type="button" title={d.help} aria-pressed={i.decision === d.value} disabled={busy}
                      onClick={() => onDecide(i, i.decision === d.value ? null : d.value)}>
                      {d.text}
                    </button>
                  ))}
                </div>
              )}
              {readOnly && i.decision && <span className="chip">{DECISION_LABELS.find((d) => d.value === i.decision)?.text}</span>}
            </div>
          ))}
        </section>
      )}

      {notes.length > 0 && (
        <section>
          <p className="caps" style={{ marginBottom: 8 }}>Notes ({notes.length})</p>
          {notes.map((i) => (
            <div key={i.id} style={{ padding: '8px 0', borderTop: '1px solid var(--line)' }}>
              <div className="small muted">{i.message}</div>
              <div className="muted tiny">{i.rule_code} <ShowLink issue={i} /></div>
            </div>
          ))}
        </section>
      )}
    </div>
  );
};

/* ─────────────────────────── Test scenarios ─────────────────────────── */
interface ScenariosProps {
  scenarios: Scenario[] | null;
  running: boolean;
  onRun: () => void;
}

export const ScenariosPanel: React.FC<ScenariosProps> = ({ scenarios, running, onRun }) => {
  const [open, setOpen] = useState<string | null>(null);
  const passed = scenarios?.filter((s) => s.outcome === 'pass').length ?? 0;

  return (
    <div>
      <p className="small muted" style={{ marginBottom: 12 }}>
        Every route from Start to End is walked. Each answer to a decision makes a separate scenario, and a scenario passes if it reaches an End box.
      </p>
      <button className="btn btn-primary" onClick={onRun} disabled={running}>{running ? 'Running…' : scenarios ? 'Run again' : 'Run test scenarios'}</button>

      {scenarios && (
        <div style={{ marginTop: 18 }}>
          <div className={`notice ${passed === scenarios.length ? 'notice-ok' : 'notice-danger'}`} style={{ marginBottom: 10 }}>
            {passed} of {scenarios.length} {scenarios.length === 1 ? 'scenario' : 'scenarios'} passed.
          </div>
          {scenarios.map((s) => (
            <div key={s.id} style={{ borderTop: '1px solid var(--line)', padding: '10px 0' }}>
              <button type="button" onClick={() => setOpen(open === s.id ? null : s.id)}
                style={{ all: 'unset', cursor: 'pointer', display: 'flex', gap: 10, alignItems: 'flex-start', width: '100%' }}>
                <span className={`chip ${s.outcome === 'pass' ? 'chip-ok' : 'chip-danger'}`}>{s.outcome === 'pass' ? 'Pass' : 'Fail'}</span>
                <span style={{ flex: 1 }} className="small">{s.name}</span>
                <span className="muted tiny">{open === s.id ? 'Hide' : 'Steps'}</span>
              </button>
              {open === s.id && (
                <div style={{ marginTop: 8, paddingLeft: 4 }}>
                  <p className="small muted" style={{ marginBottom: 6 }}>{s.message}</p>
                  <ol className="small" style={{ margin: 0, paddingLeft: 20 }}>
                    {s.steps.map((st, idx) => (
                      <li key={idx} style={{ marginBottom: 2 }}>
                        {st.label}
                        {st.taken && <span className="muted"> → {st.taken}</span>}
                      </li>
                    ))}
                  </ol>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

/* ─────────────────────────── Versions ─────────────────────────── */
interface VersionsProps {
  history: HistoryItem[];
  current: number;
  viewing: number | null;
  onView: (version: number) => void;
  onBack: () => void;
}

export const VersionsPanel: React.FC<VersionsProps> = ({ history, current, viewing, onView, onBack }) => (
  <div>
    <p className="small muted" style={{ marginBottom: 10 }}>
      Every edit is saved as a new version. Open an older one to look at it; it cannot be changed.
    </p>
    {history.map((h) => {
      const isCurrent = h.version === current;
      const isViewing = viewing === h.version || (viewing === null && isCurrent);
      return (
        <div key={h.version} style={{ display: 'flex', gap: 10, alignItems: 'flex-start', padding: '10px 0', borderTop: '1px solid var(--line)', background: isViewing ? 'var(--accent-soft)' : undefined, marginInline: -6, paddingInline: 6 }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="small"><strong>Version {h.version}</strong> {isCurrent && <span className="chip chip-accent" style={{ marginLeft: 4 }}>Current</span>}</div>
            <div className="small">{h.summary}</div>
            <div className="muted tiny">{formatDateTime(h.created_at)}</div>
          </div>
          {!isViewing && (
            <button className="btn btn-small" onClick={() => (isCurrent ? onBack() : onView(h.version))}>View</button>
          )}
        </div>
      );
    })}
  </div>
);
