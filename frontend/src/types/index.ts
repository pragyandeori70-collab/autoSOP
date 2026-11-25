export type UserRole = 'User' | 'Admin';

export const roleLabel = (role: UserRole) => (role === 'Admin' ? 'Administrator' : 'General user');

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  is_active: boolean;
  last_login?: string | null;
  created_at?: string | null;
}

export interface Project {
  id: string;
  name: string;
  description: string;
  sop_count: number;
  created_at: string;
  updated_at: string;
}

export interface ProjectDocument {
  id: string;
  title: string;
  source_file?: string | null;
  word_count?: number;
  created_at: string;
  workflow: { id: string; version: number; errors: number; warnings: number } | null;
}

export type NodeKind = 'start' | 'end' | 'activity' | 'decision';

export interface FlowNode {
  id: string;
  type: NodeKind;
  label: string;
  role: string;
  condition: string;
  source_sentence: string;
  position: { x: number; y: number };
}

export interface FlowEdge {
  id: string;
  source: string;
  target: string;
  label: string;
}

export type Decision = 'fixed' | 'kept' | 'rejected';

export interface Issue {
  id: string;
  rule_code: string;
  level: 'Error' | 'Warning' | 'Info';
  node_id?: string | null;
  message: string;
  decision?: Decision | null;
}

export interface HistoryItem {
  version: number;
  summary: string;
  created_at: string;
}

export interface FlowPayload {
  workflow: {
    id: string;
    title: string;
    project_id: string | null;
    project_name: string | null;
    current_version: number;
    nodes: FlowNode[];
    edges: FlowEdge[];
  };
  issues: Issue[];
  history: HistoryItem[];
  can_export: boolean;
}

export interface ScenarioStep {
  node_id: string;
  label: string;
  type: NodeKind;
  role: string;
  taken: string;
}

export interface Scenario {
  id: string;
  name: string;
  outcome: 'pass' | 'fail';
  message: string;
  steps: ScenarioStep[];
}

export interface AuditEntry {
  id: string;
  user_name: string;
  user_role?: string | null;
  action: string;
  target?: string;
  details?: string;
  created_at: string;
}

export interface SystemSettings {
  upload_size_limit_mb: number;
  session_timeout_minutes: number;
  llm_service: string;
  confidence_threshold: number;
}
