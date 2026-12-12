import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  RotateCcw,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import { StoredActionCard } from '../../hooks/useAgentChat';

interface AgentActionConfirmModalProps {
  card: StoredActionCard | null;
  onConfirm: () => void;
  onClose: () => void;
}

export function AgentActionConfirmModal({
  card,
  onConfirm,
  onClose,
}: AgentActionConfirmModalProps) {
  if (!card) return null;

  const { action, state, errorMessage } = card;
  const isDelete = action.operation === 'DELETE';
  const isExecuting = state === 'EXECUTING';

  const badgeClass = isDelete
    ? 'bg-red-50 text-red-700 border-red-200'
    : action.operation === 'UPDATE'
    ? 'bg-amber-50 text-amber-700 border-amber-200'
    : 'bg-blue-50 text-[#2563EB] border-blue-200';

  return (
    <div className="fixed inset-0 z-[60] bg-black/40 flex items-center justify-center p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="agent-confirm-modal-title"
        className="bg-white rounded-2xl border border-[#E2E8F0] w-full max-w-md shadow-xl overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 py-4 bg-[#F8FAFC] border-b border-[#E2E8F0] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                isDelete ? 'bg-red-100 text-red-600' : 'bg-blue-100 text-[#2563EB]'
              }`}
            >
              {isDelete ? <Trash2 className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${badgeClass}`}>
                  {action.operation}
                </span>
                {action.riskLevel === 'HIGH' && (
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-red-100 text-red-700 text-[10px] font-bold">
                    <ShieldAlert className="w-3 h-3" />
                    RỦI RO CAO
                  </span>
                )}
              </div>
              <h3
                id="agent-confirm-modal-title"
                className="text-base font-bold text-[#0F172A] truncate mt-0.5"
              >
                {action.title}
              </h3>
            </div>
          </div>

          <button
            type="button"
            disabled={isExecuting}
            onClick={onClose}
            title="Đóng"
            className="p-1.5 rounded-lg text-[#64748B] hover:text-[#0F172A] hover:bg-slate-200/70 disabled:opacity-50 transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-3.5 text-sm">
          <p className="text-xs text-[#475569] leading-relaxed">{action.description}</p>

          {action.previewFields && action.previewFields.length > 0 && (
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] divide-y divide-[#E2E8F0] text-xs">
              {action.previewFields.map((field, idx) => (
                <div key={idx} className="px-3.5 py-2 flex items-start justify-between gap-3">
                  <span className="text-[#64748B] shrink-0">{field.label}</span>
                  <span className="font-semibold text-[#0F172A] text-right break-words">
                    {field.value}
                  </span>
                </div>
              ))}
            </div>
          )}

          {action.warningMessage && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span className="leading-relaxed">{action.warningMessage}</span>
            </div>
          )}

          {state === 'FAILED' && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMessage || 'Thực thi thao tác thất bại.'}</span>
            </div>
          )}

          {/* Actions */}
          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              disabled={isExecuting}
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-sm bg-slate-100 hover:bg-slate-200 text-[#334155] font-medium disabled:opacity-50 transition-colors"
            >
              Huỷ
            </button>
            <button
              type="button"
              disabled={isExecuting}
              onClick={onConfirm}
              className={`px-4 py-2 rounded-lg text-sm font-semibold text-white disabled:opacity-60 inline-flex items-center gap-1.5 transition-colors ${
                isDelete ? 'bg-red-600 hover:bg-red-700' : 'bg-[#2563EB] hover:bg-blue-700'
              }`}
            >
              {isExecuting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{isDelete ? 'Đang xoá...' : 'Đang thực thi...'}</span>
                </>
              ) : state === 'FAILED' ? (
                <>
                  <RotateCcw className="w-4 h-4" />
                  <span>Thử lại</span>
                </>
              ) : isDelete ? (
                <>
                  <Trash2 className="w-4 h-4" />
                  <span>Xác nhận xoá</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Xác nhận</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
