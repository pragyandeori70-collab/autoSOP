import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Background,
  BackgroundVariant,
  Controls,
  MarkerType,
  ReactFlow,
  useEdgesState,
  useNodesState,
  type Connection,
  type Edge,
  type Node,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import toast from 'react-hot-toast';
import api from '../api/client';
import { downloadFile } from '../api/download';
import { nodeTypes, type FlowNodeData } from '../components/workflow/FlowNodes';
import { DetailsPanel, ProblemsPanel, ScenariosPanel, VersionsPanel } from '../components/workflow/FlowPanels';
import { useThemeStore } from '../store/themeStore';
import type { Decision, FlowEdge, FlowNode, FlowPayload, HistoryItem, Issue, NodeKind, Scenario } from '../types';

type Tab = 'details' | 'problems' | 'scenarios' | 'versions';

export const FlowPage: React.FC = () => {
  const { workflowId } = useParams<{ workflowId: string }>();
  const { theme } = useThemeStore();

  const [payload, setPayload] = useState<FlowPayload | null>(null);
  const [missing, setMissing] = useState(false);
  const [busy, setBusy] = useState(false);

  const [rawNodes, setRawNodes] = useState<FlowNode[]>([]);
  const [rawEdges, setRawEdges] = useState<FlowEdge[]>([]);
  const [issues, setIssues] = useState<Issue[]>([]);
  const [history, setHistory] = useState<HistoryItem[]>([]);

  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('details');

  // Viewing an older version (read-only snapshot)
  const [viewingVersion, setViewingVersion] = useState<number | null>(null);

  // Test scenarios state
  const [scenarios, setScenarios] = useState<Scenario[] | null>(null);
  const [runningScenarios, setRunningScenarios] = useState(false);

  // Export menu dropdown
  const [showExportMenu, setShowExportMenu] = useState(false);

  const [rfNodes, setRfNodes, onNodesChange] = useNodesState<Node>([]);
  const [rfEdges, setRfEdges, onEdgesChange] = useEdgesState<Edge>([]);

  const applyPayload = useCallback((data: FlowPayload) => {
    setPayload(data);
    setRawNodes(data.workflow.nodes);
    setRawEdges(data.workflow.edges);
    setIssues(data.issues);
    setHistory(data.history);
    setViewingVersion(null);
  }, []);

  useEffect(() => {
    if (!workflowId) return;
    api
      .get(`/workflows/${workflowId}`)
      .then((res) => applyPayload(res.data))
      .catch(() => setMissing(true));
  }, [workflowId, applyPayload]);

  // Compute node flag (Error / Open Warning) from issues
  const nodeFlags = useMemo(() => {
    const map: Record<string, 'Error' | 'Warning'> = {};
    for (const iss of issues) {
      if (!iss.node_id) continue;
      if (iss.level === 'Error') {
        map[iss.node_id] = 'Error';
      } else if (iss.level === 'Warning' && !iss.decision && map[iss.node_id] !== 'Error') {
        map[iss.node_id] = 'Warning';
      }
    }
    return map;
  }, [issues]);

  // Sync rawNodes and rawEdges to React Flow state
  useEffect(() => {
    const ink = theme === 'dark' ? '#ece6da' : '#27231e';
    const surface = theme === 'dark' ? '#211e19' : '#fcfaf6';
    const lineStrong = theme === 'dark' ? '#544d40' : '#b9b09d';

    setRfNodes(
      rawNodes.map((n) => ({
        id: n.id,
        type: n.type,
        position: n.position,
        selected: n.id === selectedNodeId,
        data: {
          label: n.label,
          role: n.role,
          kind: n.type,
          flag: nodeFlags[n.id] || null,
        } satisfies FlowNodeData,
      })),
    );

    setRfEdges(
      rawEdges.map((e) => ({
        id: e.id,
        source: e.source,
        target: e.target,
        label: e.label || '',
        selected: e.id === selectedEdgeId,
        type: 'smoothstep',
        style: {
          stroke: e.id === selectedEdgeId ? 'var(--accent)' : ink,
          strokeWidth: e.id === selectedEdgeId ? 2.4 : 1.5,
        },
        markerEnd: {
          type: MarkerType.ArrowClosed,
          color: e.id === selectedEdgeId ? 'var(--accent)' : ink,
          width: 16,
          height: 16,
        },
        labelStyle: { fill: ink, fontWeight: 500, fontSize: 11.5 },
        labelBgStyle: { fill: surface, stroke: lineStrong, strokeWidth: 1, rx: 3 },
        labelBgPadding: [6, 3] as [number, number],
      })),
    );
  }, [rawNodes, rawEdges, nodeFlags, selectedNodeId, selectedEdgeId, theme, setRfNodes, setRfEdges]);

  const readOnly = viewingVersion !== null;
  const currentVersion = payload?.workflow.current_version ?? 1;
  const nextVersion = currentVersion + 1;

  const selectedNode = useMemo(
    () => rawNodes.find((n) => n.id === selectedNodeId) ?? null,
    [rawNodes, selectedNodeId],
  );
  const selectedEdge = useMemo(
    () => rawEdges.find((e) => e.id === selectedEdgeId) ?? null,
    [rawEdges, selectedEdgeId],
  );

  const errorCount = issues.filter((i) => i.level === 'Error').length;
  const openWarningCount = issues.filter((i) => i.level === 'Warning' && !i.decision).length;

  // Save layout after dragging a box
  const handleNodeDragStop = useCallback(
    async (_: unknown, node: Node) => {
      if (readOnly || !workflowId) return;
      setRawNodes((prev) =>
        prev.map((n) => (n.id === node.id ? { ...n, position: node.position } : n)),
      );
      try {
        await api.put(`/workflows/${workflowId}/layout`, {
          positions: { [node.id]: node.position },
        });
      } catch {
        /* non-fatal layout save */
      }
    },
    [readOnly, workflowId],
  );

  // Connect two boxes with a new arrow
  const handleConnect = useCallback(
    async (conn: Connection) => {
      if (readOnly || !workflowId || !conn.source || !conn.target) return;
      setBusy(true);
      try {
        const res = await api.post(`/workflows/${workflowId}/edges`, {
          source: conn.source,
          target: conn.target,
          label: '',
        });
        applyPayload(res.data);
        toast.success(`Arrow added (version ${res.data.workflow.current_version}).`);
      } catch (err: any) {
        toast.error(err.response?.data?.error || 'Could not add that arrow.');
      } finally {
        setBusy(false);
      }
    },
    [readOnly, workflowId, applyPayload],
  );

  const handleAddNode = async (kind: NodeKind) => {
    if (readOnly || !workflowId) return;
    setBusy(true);
    try {
      const maxY = rawNodes.reduce((m, n) => Math.max(m, n.position.y), 60);
      const res = await api.post(`/workflows/${workflowId}/nodes`, {
        type: kind,
        position: { x: 340, y: maxY + 110 },
      });
      applyPayload(res.data);
      toast.success(`Box added (version ${res.data.workflow.current_version}).`);
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Could not add the box.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveNode = async (id: string, fields: { label: string; role: string; condition: string }) => {
    if (readOnly || !workflowId) return;
    setBusy(true);
    try {
      const res = await api.put(`/workflows/${workflowId}/nodes/${id}`, fields);
      applyPayload(res.data);
      toast.success(`Saved as version ${res.data.workflow.current_version}.`);
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Could not save the box.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteNode = async (id: string) => {
    if (readOnly || !workflowId) return;
    setBusy(true);
    try {
      const res = await api.delete(`/workflows/${workflowId}/nodes/${id}`);
      setSelectedNodeId(null);
      applyPayload(res.data);
      toast.success(`Box deleted (version ${res.data.workflow.current_version}).`);
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Could not delete the box.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveEdge = async (id: string, label: string) => {
    if (readOnly || !workflowId) return;
    setBusy(true);
    try {
      const res = await api.put(`/workflows/${workflowId}/edges/${id}`, { label });
      applyPayload(res.data);
      toast.success(`Arrow updated (version ${res.data.workflow.current_version}).`);
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Could not update the arrow.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteEdge = async (id: string) => {
    if (readOnly || !workflowId) return;
    setBusy(true);
    try {
      const res = await api.delete(`/workflows/${workflowId}/edges/${id}`);
      setSelectedEdgeId(null);
      applyPayload(res.data);
      toast.success(`Arrow deleted (version ${res.data.workflow.current_version}).`);
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Could not delete the arrow.');
    } finally {
      setBusy(false);
    }
  };

  const handleDecideIssue = async (issue: Issue, decision: Decision | null) => {
    if (readOnly || !workflowId) return;
    setBusy(true);
    try {
      const res = await api.post(`/workflows/${workflowId}/issues/decision`, {
        issue_key: issue.id,
        decision: decision ?? 'open',
      });
      applyPayload(res.data);
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Could not update warning.');
    } finally {
      setBusy(false);
    }
  };

  const handleRunChecks = async () => {
    if (!workflowId) return;
    setBusy(true);
    try {
      const res = await api.post(`/workflows/${workflowId}/checks`);
      if (!readOnly) applyPayload(res.data);
      setTab('problems');
      toast.success('Checks completed.');
    } catch {
      toast.error('Could not run checks.');
    } finally {
      setBusy(false);
    }
  };

  const handleRunScenarios = async () => {
    if (!workflowId) return;
    setRunningScenarios(true);
    try {
      const res = await api.post(`/workflows/${workflowId}/scenarios`);
      setScenarios(res.data.scenarios);
      setTab('scenarios');
    } catch {
      toast.error('Could not run test scenarios.');
    } finally {
      setRunningScenarios(false);
    }
  };

  const handleViewVersion = async (ver: number) => {
    if (!workflowId) return;
    if (ver === currentVersion) {
      handleBackToCurrent();
      return;
    }
    setBusy(true);
    try {
      const res = await api.get(`/workflows/${workflowId}/versions/${ver}`);
      setRawNodes(res.data.nodes);
      setRawEdges(res.data.edges);
      setIssues(res.data.issues);
      setViewingVersion(ver);
      setSelectedNodeId(null);
      setSelectedEdgeId(null);
    } catch {
      toast.error('Could not load that version.');
    } finally {
      setBusy(false);
    }
  };

  const handleBackToCurrent = () => {
    if (!payload) return;
    setRawNodes(payload.workflow.nodes);
    setRawEdges(payload.workflow.edges);
    setIssues(payload.issues);
    setViewingVersion(null);
  };

  const handleExport = async (fmt: 'json' | 'svg' | 'docx') => {
    setShowExportMenu(false);
    if (!workflowId || !payload) return;
    try {
      await downloadFile(
        `/workflows/${workflowId}/export/${fmt}`,
        `${payload.workflow.title}_v${currentVersion}.${fmt}`,
      );
      toast.success(`Exported ${fmt.toUpperCase()}.`);
    } catch (err: any) {
      toast.error(err.message || 'Could not export.');
    }
  };

  if (missing) {
    return (
      <main className="page">
        <h1>Flowchart not found</h1>
        <p className="muted" style={{ margin: '8px 0 16px' }}>It does not exist or belongs to another account.</p>
        <Link to="/projects" className="btn">Back to projects</Link>
      </main>
    );
  }

  if (!payload) {
    return (
      <main className="page">
        <p className="muted">Loading flowchart…</p>
      </main>
    );
  }

  const wf = payload.workflow;

  return (
    <main className="page" style={{ maxWidth: 1240, paddingTop: 22, paddingBottom: 32 }}>
      <div className="page-head" style={{ marginBottom: 14, paddingBottom: 14 }}>
        <div>
          <div className="crumbs">
            <Link to="/projects">Projects</Link>
            {wf.project_id && (
              <>
                {' / '}
                <Link to={`/projects/${wf.project_id}`}>{wf.project_name || 'Project'}</Link>
              </>
            )}
            {' / '}
            {wf.title}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <h1 style={{ fontSize: 25 }}>{wf.title}</h1>
            <span className="chip">
              {viewingVersion ? `Viewing version ${viewingVersion} (read-only)` : `Version ${wf.current_version}`}
            </span>
            {errorCount > 0 ? (
              <span className="chip chip-danger">
                {errorCount} {errorCount === 1 ? 'error' : 'errors'} · fix before export
              </span>
            ) : openWarningCount > 0 ? (
              <span className="chip chip-warn">
                {openWarningCount} {openWarningCount === 1 ? 'warning' : 'warnings'} to review
              </span>
            ) : (
              <span className="chip chip-ok">Passes all checks</span>
            )}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          {!readOnly && (
            <>
              <button className="btn btn-small" disabled={busy} onClick={() => handleAddNode('activity')}>
                + Step
              </button>
              <button className="btn btn-small" disabled={busy} onClick={() => handleAddNode('decision')}>
                + Decision
              </button>
              {!rawNodes.some((n) => n.type === 'start') && (
                <button className="btn btn-small" disabled={busy} onClick={() => handleAddNode('start')}>
                  + Start
                </button>
              )}
              <button className="btn btn-small" disabled={busy} onClick={() => handleAddNode('end')}>
                + End
              </button>
            </>
          )}

          <button className="btn btn-small" disabled={busy} onClick={handleRunChecks}>
            Run checks
          </button>
          <button className="btn btn-small" disabled={runningScenarios} onClick={handleRunScenarios}>
            Test scenarios
          </button>

          <div style={{ position: 'relative' }}>
            <button
              className="btn btn-primary btn-small"
              onClick={() => setShowExportMenu((v) => !v)}
              title={errorCount > 0 ? 'Fix errors before exporting' : 'Export flowchart'}
            >
              Export ▾
            </button>
            {showExportMenu && (
              <div className="menu" onMouseLeave={() => setShowExportMenu(false)}>
                <button disabled={errorCount > 0} onClick={() => handleExport('json')}>
                  JSON data (.json)
                </button>
                <button disabled={errorCount > 0} onClick={() => handleExport('svg')}>
                  SVG diagram (.svg)
                </button>
                <button disabled={errorCount > 0} onClick={() => handleExport('docx')}>
                  Word report (.docx)
                </button>
                {errorCount > 0 && (
                  <div className="muted tiny" style={{ padding: '6px 10px', borderTop: '1px solid var(--line)' }}>
                    Fix the {errorCount} {errorCount === 1 ? 'error' : 'errors'} to enable export.
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {readOnly && (
        <div className="notice notice-warn" style={{ marginBottom: 12, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <span>
            You are looking at <strong>version {viewingVersion}</strong>. Older versions are read-only.
          </span>
          <button className="btn btn-small" onClick={handleBackToCurrent}>
            Return to current (version {currentVersion})
          </button>
        </div>
      )}

      <div className="flow-wrap">
        <div className="flow-canvas">
          <ReactFlow
            nodes={rfNodes}
            edges={rfEdges}
            nodeTypes={nodeTypes}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onNodeDragStop={handleNodeDragStop}
            onConnect={handleConnect}
            nodesDraggable={!readOnly}
            nodesConnectable={!readOnly}
            onNodeClick={(_, n) => {
              setSelectedNodeId(n.id);
              setSelectedEdgeId(null);
              setTab('details');
            }}
            onEdgeClick={(_, e) => {
              setSelectedEdgeId(e.id);
              setSelectedNodeId(null);
              setTab('details');
            }}
            onPaneClick={() => {
              setSelectedNodeId(null);
              setSelectedEdgeId(null);
            }}
            fitView
          >
            <Background
              variant={BackgroundVariant.Dots}
              gap={22}
              size={1.2}
              color={theme === 'dark' ? '#463f34' : '#c9c1b0'}
            />
            <Controls showInteractive={false} />
          </ReactFlow>
        </div>

        <aside className="flow-side">
          <div className="tabs" role="tablist">
            <button
              type="button"
              role="tab"
              className="tab"
              aria-selected={tab === 'details'}
              onClick={() => setTab('details')}
            >
              Details
            </button>
            <button
              type="button"
              role="tab"
              className="tab"
              aria-selected={tab === 'problems'}
              onClick={() => setTab('problems')}
            >
              Checks ({errorCount + openWarningCount})
            </button>
            <button
              type="button"
              role="tab"
              className="tab"
              aria-selected={tab === 'scenarios'}
              onClick={() => setTab('scenarios')}
            >
              Scenarios
            </button>
            <button
              type="button"
              role="tab"
              className="tab"
              aria-selected={tab === 'versions'}
              onClick={() => setTab('versions')}
            >
              Versions ({history.length})
            </button>
          </div>

          <div className="flow-side-body">
            {tab === 'details' && (
              <DetailsPanel
                node={selectedNode}
                edge={selectedEdge}
                nodes={rawNodes}
                readOnly={readOnly}
                busy={busy}
                nextVersion={nextVersion}
                onSaveNode={handleSaveNode}
                onDeleteNode={handleDeleteNode}
                onSaveEdge={handleSaveEdge}
                onDeleteEdge={handleDeleteEdge}
              />
            )}

            {tab === 'problems' && (
              <ProblemsPanel
                issues={issues}
                readOnly={readOnly}
                busy={busy}
                onDecide={handleDecideIssue}
                onShow={(nodeId) => {
                  setSelectedNodeId(nodeId);
                  setSelectedEdgeId(null);
                  setTab('details');
                }}
              />
            )}

            {tab === 'scenarios' && (
              <ScenariosPanel
                scenarios={scenarios}
                running={runningScenarios}
                onRun={handleRunScenarios}
              />
            )}

            {tab === 'versions' && (
              <VersionsPanel
                history={history}
                current={currentVersion}
                viewing={viewingVersion}
                onView={handleViewVersion}
                onBack={handleBackToCurrent}
              />
            )}
          </div>
        </aside>
      </div>
    </main>
  );
};
