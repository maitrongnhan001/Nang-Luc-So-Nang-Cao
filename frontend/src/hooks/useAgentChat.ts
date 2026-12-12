import { useCallback, useEffect, useState } from 'react';
import {
  AgentChatMessageInput,
  AgentStatus,
  ExportDatasetItem,
  PendingActionItem,
  ToolTraceItem,
  executeAgentAction,
  fetchAgentStatus,
  sendAgentChat,
} from '../api/agentApi';

export type ActionCardState = 'PENDING' | 'EXECUTING' | 'EXECUTED' | 'CANCELLED' | 'FAILED';

export interface StoredActionCard {
  action: PendingActionItem;
  state: ActionCardState;
  resultSummary?: string;
  errorMessage?: string;
}

export function isCreateInsertAction(action: PendingActionItem): boolean {
  return action.operation === 'CREATE';
}

export function isPopupAction(action: PendingActionItem): boolean {
  return (
    action.operation === 'CREATE' ||
    action.operation === 'UPDATE' ||
    action.operation === 'DELETE'
  );
}

export interface AgentChatEntry {
  id: string;
  role: 'USER' | 'ASSISTANT';
  content: string;
  timestamp: string;
  isError?: boolean;
  toolTraces?: ToolTraceItem[];
  actions?: StoredActionCard[];
  exportDatasets?: ExportDatasetItem[];
  model?: string;
  latencyMs?: number;
}

const STORAGE_KEY = 'ctu_agent_chat_v1';
const MAX_STORED_MESSAGES = 40;
const MAX_CONTEXT_MESSAGES = 20;

function loadStoredMessages(): AgentChatEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as AgentChatEntry[];
    if (!Array.isArray(parsed)) return [];
    return parsed.slice(-MAX_STORED_MESSAGES).map((entry) => ({
      ...entry,
      actions: entry.actions?.map((card) =>
        card.state === 'EXECUTING' ? { ...card, state: 'PENDING' as const } : card
      ),
    }));
  } catch {
    return [];
  }
}

function saveStoredMessages(messages: AgentChatEntry[]) {
  const recent = messages.slice(-MAX_STORED_MESSAGES);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(recent));
  } catch {
    try {
      const compact = recent.map(({ exportDatasets: _ignored, ...rest }) => rest);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(compact));
    } catch {
      // Ignore storage quota or private-mode errors
    }
  }
}

function formatMessageForHistory(entry: AgentChatEntry): string {
  if (!entry.actions || entry.actions.length === 0) {
    return entry.content;
  }
  const annotations = entry.actions.map((card) => {
    const type = card.action.actionType;
    if (card.state === 'EXECUTED') {
      return `[Hành động ${type}: ĐÃ THỰC THI - ${card.resultSummary || 'Thành công'}]`;
    }
    if (card.state === 'CANCELLED') {
      return `[Hành động ${type}: ĐÃ HUỶ bởi người dùng]`;
    }
    if (card.state === 'FAILED') {
      return `[Hành động ${type}: THẤT BẠI - ${card.errorMessage || 'Lỗi'}]`;
    }
    if (card.action.operation === 'DELETE') {
      return `[Hộp thoại xác nhận xoá ${type}: ĐANG MỞ chờ người dùng xác nhận trên popup]`;
    }
    if (isPopupAction(card.action)) {
      return `[Biểu mẫu ${type}: ĐANG MỞ chờ người dùng kiểm tra & lưu]`;
    }
    return `[Hành động ${type}: ĐANG CHỜ người dùng xác nhận]`;
  });
  return `${entry.content}\n${annotations.join('\n')}`.slice(0, 4000);
}

interface UseAgentChatOptions {
  isOpen: boolean;
  activeTab: string;
  lang?: string;
  onDataMutated: (affectedTabs: string[], summary: string) => void;
  onInsertActionsProposed?: (messageId: string, cards: StoredActionCard[]) => void;
}

export function useAgentChat({
  isOpen,
  activeTab,
  lang = 'vi',
  onDataMutated,
  onInsertActionsProposed,
}: UseAgentChatOptions) {
  const [messages, setMessages] = useState<AgentChatEntry[]>(loadStoredMessages);
  const [status, setStatus] = useState<AgentStatus | null>(null);
  const [isSending, setIsSending] = useState(false);

  useEffect(() => {
    saveStoredMessages(messages);
  }, [messages]);

  const refreshStatus = useCallback(async () => {
    try {
      const res = await fetchAgentStatus(lang);
      setStatus(res.data);
    } catch {
      setStatus({ configured: false, provider: 'agy-cli', model: 'unavailable', servedByNode: 1 });
    }
  }, [lang]);

  useEffect(() => {
    if (isOpen) {
      refreshStatus();
    }
  }, [isOpen, refreshStatus]);

  const sendMessage = useCallback(
    async (rawText: string) => {
      const text = rawText.trim();
      if (!text || isSending) return;

      const userEntry: AgentChatEntry = {
        id: `usr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        role: 'USER',
        content: text,
        timestamp: new Date().toISOString(),
      };

      const nextMessages = [...messages, userEntry].slice(-MAX_STORED_MESSAGES);
      setMessages(nextMessages);
      setIsSending(true);

      const contextPayload: AgentChatMessageInput[] = nextMessages
        .filter((m) => !m.isError)
        .slice(-MAX_CONTEXT_MESSAGES)
        .map((m) => ({
          role: m.role,
          content: formatMessageForHistory(m),
        }));

      try {
        const res = await sendAgentChat(contextPayload, activeTab, lang);
        const data = res.data;
        const assistantEntry: AgentChatEntry = {
          id: `ast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          role: 'ASSISTANT',
          content: data.reply,
          timestamp: new Date().toISOString(),
          toolTraces: data.toolTraces || [],
          actions: (data.pendingActions || []).map((action) => ({
            action,
            state: 'PENDING' as const,
          })),
          exportDatasets: data.exportDatasets || [],
          model: data.model,
          latencyMs: data.latencyMs,
        };
        setMessages((prev) => [...prev, assistantEntry].slice(-MAX_STORED_MESSAGES));
        const popupCards = (assistantEntry.actions || []).filter((c) => isPopupAction(c.action));
        if (popupCards.length > 0) {
          onInsertActionsProposed?.(assistantEntry.id, popupCards);
        }
      } catch (err: unknown) {
        const errMsg = (err as Error).message || 'Không thể kết nối đến trợ lý AI.';
        const errEntry: AgentChatEntry = {
          id: `err-${Date.now()}`,
          role: 'ASSISTANT',
          content: errMsg,
          timestamp: new Date().toISOString(),
          isError: true,
        };
        setMessages((prev) => [...prev, errEntry].slice(-MAX_STORED_MESSAGES));
      } finally {
        setIsSending(false);
      }
    },
    [messages, activeTab, lang, isSending, onInsertActionsProposed]
  );

  const updateActionCard = useCallback(
    (messageId: string, actionId: string, updater: (card: StoredActionCard) => StoredActionCard) => {
      setMessages((prev) =>
        prev.map((msg) => {
          if (msg.id !== messageId || !msg.actions) return msg;
          return {
            ...msg,
            actions: msg.actions.map((card) =>
              card.action.actionId === actionId ? updater(card) : card
            ),
          };
        })
      );
    },
    []
  );

  const confirmAction = useCallback(
    async (messageId: string, card: StoredActionCard): Promise<boolean> => {
      if (card.state === 'EXECUTING' || card.state === 'EXECUTED') return false;

      updateActionCard(messageId, card.action.actionId, (prev) => ({
        ...prev,
        state: 'EXECUTING',
        errorMessage: undefined,
      }));

      try {
        const res = await executeAgentAction(card.action.actionType, card.action.arguments, lang);
        const result = res.data;
        updateActionCard(messageId, card.action.actionId, (prev) => ({
          ...prev,
          state: 'EXECUTED',
          resultSummary: result.summary,
          errorMessage: undefined,
        }));
        onDataMutated(result.affectedTabs || card.action.affectedTabs || [], result.summary);
        return true;
      } catch (err: unknown) {
        const errMsg = (err as Error).message || 'Không thể thực thi thao tác.';
        updateActionCard(messageId, card.action.actionId, (prev) => ({
          ...prev,
          state: 'FAILED',
          errorMessage: errMsg,
        }));
        return false;
      }
    },
    [lang, onDataMutated, updateActionCard]
  );

  const cancelAction = useCallback(
    (messageId: string, actionId: string) => {
      updateActionCard(messageId, actionId, (prev) => ({
        ...prev,
        state: 'CANCELLED',
        errorMessage: undefined,
      }));
    },
    [updateActionCard]
  );

  const completePopupAction = useCallback(
    (messageId: string, actionId: string, summary: string) => {
      updateActionCard(messageId, actionId, (prev) => ({
        ...prev,
        state: 'EXECUTED',
        resultSummary: summary,
        errorMessage: undefined,
      }));
    },
    [updateActionCard]
  );

  const clearHistory = useCallback(() => {
    setMessages([]);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  }, []);

  return {
    messages,
    status,
    isSending,
    sendMessage,
    confirmAction,
    cancelAction,
    completePopupAction,
    clearHistory,
    refreshStatus,
  };
}
