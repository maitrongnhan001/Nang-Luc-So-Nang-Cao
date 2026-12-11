import { ApiResponse, apiRequest } from './client';

export interface AgentStatus {
  configured: boolean;
  provider: string;
  model: string;
  servedByNode: number;
}

export interface AgentChatMessageInput {
  role: 'USER' | 'ASSISTANT';
  content: string;
}

export interface ToolTraceItem {
  toolName: string;
  mode: 'READ' | 'WRITE_PROPOSED' | string;
  success: boolean;
  summary: string;
}

export interface PreviewField {
  label: string;
  value: string;
}

export interface PendingActionItem {
  actionId: string;
  actionType: string;
  operation: 'CREATE' | 'UPDATE' | 'DELETE' | 'SIMULATE' | string;
  riskLevel: 'LOW' | 'MEDIUM' | 'HIGH' | string;
  title: string;
  description: string;
  warningMessage?: string;
  affectedTabs: string[];
  previewFields: PreviewField[];
  arguments: Record<string, unknown>;
}

export interface ExportDatasetItem {
  toolName: string;
  title: string;
  sheetName: string;
  columns: string[];
  rows: (string | number | boolean | null)[][];
}

export interface AgentChatResponse {
  reply: string;
  toolTraces: ToolTraceItem[];
  pendingActions: PendingActionItem[];
  exportDatasets?: ExportDatasetItem[];
  provider: string;
  model: string;
  latencyMs: number;
  servedByNode: number;
}

export interface ExecuteAgentActionResponse {
  status: string;
  actionType: string;
  summary: string;
  affectedTabs: string[];
  resultData?: unknown;
  servedByNode: number;
}

export async function fetchAgentStatus(lang: string = 'vi'): Promise<ApiResponse<AgentStatus>> {
  return apiRequest<AgentStatus>('/api/agent/status', {
    headers: { 'Accept-Language': lang },
  });
}

export async function sendAgentChat(
  messages: AgentChatMessageInput[],
  activeTab: string,
  lang: string = 'vi'
): Promise<ApiResponse<AgentChatResponse>> {
  return apiRequest<AgentChatResponse>('/api/agent/chat', {
    method: 'POST',
    headers: { 'Accept-Language': lang },
    body: JSON.stringify({ messages, activeTab }),
  });
}

export async function executeAgentAction(
  actionType: string,
  args: Record<string, unknown>,
  lang: string = 'vi'
): Promise<ApiResponse<ExecuteAgentActionResponse>> {
  return apiRequest<ExecuteAgentActionResponse>('/api/agent/actions/execute', {
    method: 'POST',
    headers: { 'Accept-Language': lang },
    body: JSON.stringify({ actionType, arguments: args }),
  });
}
