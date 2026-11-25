import React from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import type { NodeKind } from '../../types';

/** Sizes of the boxes. The SVG export draws them at the same sizes. */
export const SIZES: Record<NodeKind, { w: number; h: number }> = {
  start: { w: 130, h: 44 },
  end: { w: 130, h: 44 },
  activity: { w: 210, h: 64 },
  decision: { w: 230, h: 96 },
};

export type FlowNodeData = {
  label: string;
  role: string;
  kind: NodeKind;
  flag: 'Error' | 'Warning' | null;
  [key: string]: unknown;
};

const Flag: React.FC<{ flag: FlowNodeData['flag'] }> = ({ flag }) =>
  flag ? <span className={`fnode-flag ${flag === 'Error' ? 'error' : 'warning'}`} title={flag === 'Error' ? 'Has an error' : 'Has a warning'} /> : null;

const Pill: React.FC<NodeProps> = ({ data, selected }) => {
  const d = data as FlowNodeData;
  const { w, h } = SIZES[d.kind];
  return (
    <div className={`fnode fnode-pill fnode-${d.kind}${selected ? ' is-selected' : ''}`} style={{ width: w, height: h }}>
      {d.kind === 'end' && <Handle type="target" position={Position.Top} />}
      {d.label}
      {d.kind === 'start' && <Handle type="source" position={Position.Bottom} />}
      <Flag flag={d.flag} />
    </div>
  );
};

const Step: React.FC<NodeProps> = ({ data, selected }) => {
  const d = data as FlowNodeData;
  const { w, h } = SIZES.activity;
  return (
    <div className={`fnode fnode-step${selected ? ' is-selected' : ''}`} style={{ width: w, height: h }}>
      <Handle type="target" position={Position.Top} />
      <div className="fnode-clamp">{d.label}</div>
      {d.role && <div className="who">{d.role}</div>}
      <Handle type="source" position={Position.Bottom} />
      <Flag flag={d.flag} />
    </div>
  );
};

const Decision: React.FC<NodeProps> = ({ data, selected }) => {
  const d = data as FlowNodeData;
  const { w, h } = SIZES.decision;
  return (
    <div className={`fnode fnode-decision${selected ? ' is-selected' : ''}`} style={{ width: w, height: h }}>
      <Handle type="target" position={Position.Top} />
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`}>
        <polygon points={`${w / 2},2 ${w - 2},${h / 2} ${w / 2},${h - 2} 2,${h / 2}`} />
      </svg>
      <div className="txt">
        <span className="fnode-clamp fnode-clamp-3">{d.label}</span>
      </div>
      <Handle type="source" position={Position.Bottom} />
      <Flag flag={d.flag} />
    </div>
  );
};

export const nodeTypes = { start: Pill, end: Pill, activity: Step, decision: Decision };
