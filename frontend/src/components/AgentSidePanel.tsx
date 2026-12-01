import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Bot,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  FileText,
  Loader2,
  RotateCcw,
  Send,
  ShieldAlert,
  Trash2,
  Wrench,
  X,
  XCircle,
} from 'lucide-react';
import { AgentChatEntry, StoredActionCard, isCreateInsertAction } from '../hooks/useAgentChat';
import { AgentStatus, ToolTraceItem } from '../api/agentApi';

interface AgentSidePanelProps {
  isOpen: boolean;
  onClose: () => void;
  activeTab: string;
  activeTabLabel: string;
  onNavigateTab: (tab: string) => void;
  messages: AgentChatEntry[];
  status: AgentStatus | null;
  isSending: boolean;
  onSendMessage: (text: string) => void;
  onConfirmAction: (messageId: string, card: StoredActionCard) => void;
  onCancelAction: (messageId: string, actionId: string) => void;
  onOpenInsertForm: (messageId: string, card: StoredActionCard) => void;
  onClearHistory: () => void;
}

const TAB_LABELS: Record<string, string> = {
  students: 'Quản lý Sinh viên',
  grades: 'Học phần & Điểm số',
  contracts: 'Hợp đồng Học phí',
  analytics: 'Thống kê & Xếp hạng',
  cluster: 'Giám sát Cụm 4 Node',
};

const STARTER_PROMPTS = [
  'Có bao nhiêu sinh viên đang theo học và ai đứng đầu BXH GPA?',
  'Liệt kê danh sách các khoa và trạng thái cụm 4 node hiện tại.',
  'Tính học phí dự kiến học kỳ 2024 - 2025 HK1 cho sinh viên SV20210001.',
  'Thêm sinh viên Trần Minh Khôi, nam, sinh ngày 2004-06-15, khoa Công nghệ Thông tin.',
  'Kiểm tra bảng điểm học phần CS403.',
];

function renderInlineFormatting(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-[#0F172A]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={idx}
          className="px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 font-mono text-[11px] text-[#2563EB]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function SafeMessageBody({ content, isUser }: { content: string; isUser: boolean }) {
  if (isUser) {
    return <p className="whitespace-pre-wrap text-[13px] leading-relaxed">{content}</p>;
  }

  const lines = content.split(/\r?\n/);
  const blocks: React.ReactNode[] = [];
  let listItems: string[] = [];

  const flushList = (keyPrefix: string) => {
    if (listItems.length === 0) return;
    blocks.push(
      <ul key={`${keyPrefix}-ul`} className="list-disc pl-4 space-y-1 my-1.5 text-[13px] text-[#334155]">
        {listItems.map((item, idx) => (
          <li key={idx}>{renderInlineFormatting(item)}</li>
        ))}
      </ul>
    );
    listItems = [];
  };

  lines.forEach((line, idx) => {
    const trimmed = line.trim();
    if (trimmed.startsWith('- ') || trimmed.startsWith('• ')) {
      listItems.push(trimmed.slice(2).trim());
    } else {
      flushList(`b-${idx}`);
      if (trimmed.length > 0) {
        blocks.push(
          <p key={`p-${idx}`} className="text-[13px] leading-relaxed text-[#1E293B] my-1">
            {renderInlineFormatting(trimmed)}
          </p>
        );
      }
    }
  });
  flushList('end');

  return <div>{blocks}</div>;
}

function ToolTraceDisclosure({ traces }: { traces: ToolTraceItem[] }) {
  const [expanded, setExpanded] = useState(false);
  if (!traces || traces.length === 0) return null;

  return (
    <div className="mt-2 border border-[#E2E8F0] rounded-lg bg-[#F8FAFC]">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="w-full px-2.5 py-1.5 flex items-center justify-between text-[11px] text-[#475569] hover:text-[#0F172A]"
      >
        <span className="inline-flex items-center gap-1.5 font-medium">
          <Wrench className="w-3 h-3 text-[#2563EB]" />
          <span>Đã gọi {traces.length} công cụ</span>
        </span>
        {expanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
      </button>
      {expanded && (
        <div className="px-2.5 pb-2 space-y-1 border-t border-[#E2E8F0] pt-1.5">
          {traces.map((t, idx) => (
            <div key={idx} className="flex items-start justify-between gap-2 text-[11px]">
              <span className="inline-flex items-center gap-1.5 font-mono text-[#0F172A] shrink-0">
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    t.success ? 'bg-emerald-500' : 'bg-red-500'
                  }`}
                />
                {t.toolName}
              </span>
              <span className="text-[#64748B] text-right truncate">{t.summary}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function InsertFormStatusBanner({
  card,
  activeTab,
  onOpenForm,
  onNavigateTab,
}: {
  card: StoredActionCard;
  activeTab: string;
  onOpenForm: () => void;
  onNavigateTab: (tab: string) => void;
}) {
  const { action, state, resultSummary } = card;
  const targetTab = action.affectedTabs?.find((t) => t !== activeTab) || action.affectedTabs?.[0];

  if (state === 'EXECUTED') {
    return (
      <div className="mt-2.5 p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs space-y-1.5">
        <div className="flex items-center gap-1.5 font-semibold">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{resultSummary || 'Đã lưu dữ liệu thành công!'}</span>
        </div>
        {targetTab && targetTab !== activeTab && (
          <button
            type="button"
            onClick={() => onNavigateTab(targetTab)}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2563EB] hover:underline"
          >
            <span>Mở trang {TAB_LABELS[targetTab] || targetTab}</span>
            <ArrowUpRight className="w-3 h-3" />
          </button>
        )}
      </div>
    );
  }

  if (state === 'CANCELLED') {
    return (
      <div className="mt-2.5 p-2.5 rounded-xl bg-slate-100 border border-slate-200 text-[#475569] text-xs flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 font-medium">
          <XCircle className="w-4 h-4 text-[#64748B] shrink-0" />
          <span>Đã đóng biểu mẫu — chưa lưu dữ liệu.</span>
        </span>
        <button
          type="button"
          onClick={onOpenForm}
          className="px-2.5 py-1 rounded-lg bg-white border border-slate-300 hover:border-[#2563EB] text-[#2563EB] font-semibold text-[11px] shrink-0 transition-colors"
        >
          Mở lại biểu mẫu
        </button>
      </div>
    );
  }

  return (
    <div className="mt-2.5 p-3 rounded-xl bg-blue-50/70 border border-blue-200 text-xs space-y-2">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <FileText className="w-4 h-4 text-[#2563EB] shrink-0" />
          <span className="font-semibold text-[#0F172A] truncate">
            Đã mở biểu mẫu: {action.title}
          </span>
        </div>
        <button
          type="button"
          onClick={onOpenForm}
          className="px-2.5 py-1 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white font-semibold text-[11px] shrink-0 transition-colors"
        >
          Mở biểu mẫu
        </button>
      </div>
      <p className="text-[11px] text-[#475569]">
        Kiểm tra hoặc chỉnh sửa thông tin trực tiếp trên cửa sổ biểu mẫu rồi nhấn Lưu.
      </p>
    </div>
  );
}

function ActionConfirmationCard({
  card,
  activeTab,
  onConfirm,
  onCancel,
  onNavigateTab,
}: {
  card: StoredActionCard;
  activeTab: string;
  onConfirm: () => void;
  onCancel: () => void;
  onNavigateTab: (tab: string) => void;
}) {
  const { action, state, resultSummary, errorMessage } = card;
  const opBadgeClass =
    action.operation === 'CREATE'
      ? 'bg-blue-50 text-[#2563EB] border-blue-200'
      : action.operation === 'UPDATE'
      ? 'bg-amber-50 text-amber-700 border-amber-200'
      : 'bg-red-50 text-red-700 border-red-200';

  const targetTab = action.affectedTabs?.find((t) => t !== activeTab) || action.affectedTabs?.[0];

  return (
    <div className="mt-2.5 rounded-xl border border-[#CBD5E1] bg-white shadow-xs overflow-hidden">
      <div className="px-3.5 py-2.5 bg-[#F8FAFC] border-b border-[#E2E8F0] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className={`px-2 py-0.5 rounded text-[10px] font-bold border shrink-0 ${opBadgeClass}`}>
            {action.operation}
          </span>
          <span className="font-bold text-xs text-[#0F172A] truncate">{action.title}</span>
        </div>
        {action.riskLevel === 'HIGH' && (
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-red-100 text-red-700 text-[10px] font-bold shrink-0">
            <ShieldAlert className="w-3 h-3" />
            RỦI RO CAO
          </span>
        )}
      </div>

      <div className="p-3.5 space-y-2.5 text-xs">
        <p className="text-[#475569] leading-relaxed">{action.description}</p>

        {action.previewFields && action.previewFields.length > 0 && (
          <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] divide-y divide-[#E2E8F0]">
            {action.previewFields.map((field, idx) => (
              <div key={idx} className="px-3 py-1.5 flex items-start justify-between gap-3">
                <span className="text-[#64748B] shrink-0">{field.label}</span>
                <span className="font-semibold text-[#0F172A] text-right break-words">{field.value}</span>
              </div>
            ))}
          </div>
        )}

        {action.warningMessage && (
          <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-red-700 flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{action.warningMessage}</span>
          </div>
        )}

        {state === 'PENDING' && (
          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onCancel}
              className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-[#334155] font-semibold transition-colors"
            >
              Huỷ
            </button>
            <button
              type="button"
              onClick={onConfirm}
              className="px-3.5 py-1.5 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white font-semibold transition-colors inline-flex items-center gap-1.5"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Xác nhận</span>
            </button>
          </div>
        )}

        {state === 'EXECUTING' && (
          <div className="flex items-center gap-2 text-[#2563EB] font-semibold pt-1">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Đang thực thi giao dịch...</span>
          </div>
        )}

        {state === 'EXECUTED' && (
          <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 space-y-1.5">
            <div className="flex items-center gap-1.5 font-semibold">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{resultSummary || 'Đã thực thi thành công!'}</span>
            </div>
            {targetTab && targetTab !== activeTab && (
              <button
                type="button"
                onClick={() => onNavigateTab(targetTab)}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2563EB] hover:underline"
              >
                <span>Mở trang {TAB_LABELS[targetTab] || targetTab}</span>
                <ArrowUpRight className="w-3 h-3" />
              </button>
            )}
          </div>
        )}

        {state === 'CANCELLED' && (
          <div className="p-2 rounded-lg bg-slate-100 text-[#64748B] flex items-center gap-1.5 font-medium">
            <XCircle className="w-4 h-4 shrink-0" />
            <span>Đã huỷ — không có dữ liệu nào bị thay đổi.</span>
          </div>
        )}

        {state === 'FAILED' && (
          <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-red-700 space-y-2">
            <div className="flex items-start gap-1.5">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMessage || 'Thực thi thất bại.'}</span>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={onCancel}
                className="px-2.5 py-1 rounded bg-white border border-red-200 text-red-700 hover:bg-red-100 font-medium"
              >
                Đóng
              </button>
              <button
                type="button"
                onClick={onConfirm}
                className="px-2.5 py-1 rounded bg-red-600 text-white hover:bg-red-700 font-semibold inline-flex items-center gap-1"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Thử lại</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export function AgentSidePanel({
  isOpen,
  onClose,
  activeTab,
  activeTabLabel,
  onNavigateTab,
  messages,
  status,
  isSending,
  onSendMessage,
  onConfirmAction,
  onCancelAction,
  onOpenInsertForm,
  onClearHistory,
}: AgentSidePanelProps) {
  const [draft, setDraft] = useState('');
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (isOpen && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [isOpen, messages, isSending]);

  if (!isOpen) return null;

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!draft.trim() || isSending) return;
    const text = draft;
    setDraft('');
    onSendMessage(text);
  };

  return (
    <>
      {/* Mobile / Tablet backdrop */}
      <div
        onClick={onClose}
        className="fixed inset-0 bg-black/30 z-40 lg:hidden"
        aria-hidden="true"
      />

      <aside className="fixed right-0 top-0 bottom-0 z-50 w-full max-w-[420px] lg:static lg:z-auto lg:w-[400px] xl:w-[420px] lg:h-screen lg:sticky lg:top-0 bg-white border-l border-[#E2E8F0] flex flex-col shrink-0 shadow-2xl lg:shadow-none">
        {/* Drawer Header */}
        <div className="h-16 px-4 border-b border-[#E2E8F0] flex items-center justify-between gap-2 shrink-0 bg-[#F8FAFC]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#2563EB] text-white flex items-center justify-center shrink-0">
              <Bot className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold text-[#0F172A] truncate">Trợ lý AI Hệ thống</div>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {messages.length > 0 && (
              <button
                type="button"
                onClick={onClearHistory}
                title="Xoá lịch sử trò chuyện"
                className="p-2 rounded-lg text-[#64748B] hover:text-red-600 hover:bg-red-50 transition-colors"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              title="Đóng bảng trợ lý"
              className="p-2 rounded-lg text-[#64748B] hover:text-[#0F172A] hover:bg-slate-200/70 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Unconfigured Status Banner */}
        {status && !status.configured && (
          <div className="mx-3 mt-3 p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <div className="font-bold">Chưa kết nối được máy chủ Agent API</div>
              <p className="mt-0.5 text-amber-800">
                Kiểm tra dịch vụ <code className="font-mono">project/agent-api</code> và biến môi trường{' '}
                <code className="font-mono">AGY_REMOTE_URL</code> trên máy chủ backend.
              </p>
            </div>
          </div>
        )}

        {/* Chat Messages Area */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-4 bg-[#F8FAFC]/60">
          {messages.length === 0 ? (
            <div className="space-y-4 pt-2">
              <div className="p-4 rounded-xl bg-white border border-[#E2E8F0] space-y-2 shadow-xs">
                <div className="text-sm font-bold text-[#0F172A]">
                  Hỏi đáp dữ liệu &amp; thao tác bằng ngôn ngữ tự nhiên
                </div>
                <p className="text-xs text-[#64748B] leading-relaxed">
                  Trợ lý chạy qua <code className="font-mono text-[#2563EB]">agy CLI</code> cục bộ trong sandbox an
                  toàn. Lệnh thêm dữ liệu mới sẽ tự động mở <strong>Biểu mẫu điền sẵn</strong> để bạn kiểm tra &amp;
                  chỉnh sửa; các thao tác sửa hoặc xoá hiển thị <strong>Thẻ xác nhận</strong> trước khi lưu vào
                  YugabyteDB.
                </p>
              </div>

              <div className="space-y-2">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B] px-1">
                  Gợi ý nhanh
                </div>
                {STARTER_PROMPTS.map((prompt, idx) => (
                  <button
                    key={idx}
                    type="button"
                    disabled={isSending}
                    onClick={() => onSendMessage(prompt)}
                    className="w-full text-left px-3.5 py-2.5 rounded-xl bg-white border border-[#E2E8F0] hover:border-[#2563EB] hover:bg-blue-50/40 text-xs text-[#334155] transition-colors shadow-xs disabled:opacity-50"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => {
              const isUser = msg.role === 'USER';
              return (
                <div key={msg.id} className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}>
                  <div
                    className={`max-w-[92%] rounded-2xl px-3.5 py-2.5 shadow-xs ${
                      isUser
                        ? 'bg-[#2563EB] text-white rounded-br-sm'
                        : msg.isError
                        ? 'bg-red-50 border border-red-200 text-red-800 rounded-bl-sm'
                        : 'bg-white border border-[#E2E8F0] text-[#0F172A] rounded-bl-sm'
                    }`}
                  >
                    <SafeMessageBody content={msg.content} isUser={isUser} />

                    {!isUser && msg.toolTraces && msg.toolTraces.length > 0 && (
                      <ToolTraceDisclosure traces={msg.toolTraces} />
                    )}

                    {!isUser &&
                      msg.actions?.map((card) =>
                        isCreateInsertAction(card.action) ? (
                          <InsertFormStatusBanner
                            key={card.action.actionId}
                            card={card}
                            activeTab={activeTab}
                            onOpenForm={() => onOpenInsertForm(msg.id, card)}
                            onNavigateTab={onNavigateTab}
                          />
                        ) : (
                          <ActionConfirmationCard
                            key={card.action.actionId}
                            card={card}
                            activeTab={activeTab}
                            onConfirm={() => onConfirmAction(msg.id, card)}
                            onCancel={() => onCancelAction(msg.id, card.action.actionId)}
                            onNavigateTab={onNavigateTab}
                          />
                        )
                      )}
                  </div>
                  {!isUser && msg.latencyMs !== undefined && (
                    <span className="mt-1 px-1 text-[10px] text-[#94A3B8]">
                      {(msg.latencyMs / 1000).toFixed(1)}s
                    </span>
                  )}
                </div>
              );
            })
          )}

          {isSending && (
            <div className="flex items-start">
              <div className="px-3.5 py-2.5 rounded-2xl rounded-bl-sm bg-white border border-[#E2E8F0] shadow-xs flex items-center gap-2 text-xs text-[#475569]">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#2563EB]" />
                <span>Đang xử lý qua agy CLI &amp; truy vấn dữ liệu...</span>
              </div>
            </div>
          )}
        </div>

        {/* Composer Footer */}
        <form onSubmit={handleSubmit} className="p-3 border-t border-[#E2E8F0] bg-white space-y-2 shrink-0">
          <div className="flex items-center justify-between text-[11px] text-[#64748B] px-1">
            <span>
              Ngữ cảnh trang: <strong className="text-[#0F172A]">{activeTabLabel}</strong>
            </span>
            <span>Enter gửi · Shift+Enter xuống dòng</span>
          </div>

          <div className="flex items-end gap-2">
            <textarea
              rows={2}
              value={draft}
              disabled={isSending}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSubmit();
                }
              }}
              placeholder="Nhập câu hỏi hoặc yêu cầu thao tác..."
              className="flex-1 resize-none border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none rounded-xl px-3 py-2 text-xs bg-[#F8FAFC] text-[#0F172A] disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={!draft.trim() || isSending}
              className="h-10 px-3.5 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white disabled:opacity-50 inline-flex items-center justify-center transition-colors shrink-0"
              title="Gửi tin nhắn"
            >
              {isSending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            </button>
          </div>
        </form>
      </aside>
    </>
  );
}
