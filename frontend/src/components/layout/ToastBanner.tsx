import { AlertTriangle, CheckCircle2, X } from 'lucide-react';

export interface ToastState {
  msg: string;
  type: 'success' | 'error';
}

interface ToastBannerProps {
  toast: ToastState | null;
  isAgentOpen: boolean;
  onDismiss: () => void;
}

export function ToastBanner({ toast, isAgentOpen, onDismiss }: ToastBannerProps) {
  if (!toast) return null;

  return (
    <div
      className={`fixed top-6 z-50 px-4 py-3 rounded-xl shadow-xl text-sm font-medium flex items-center gap-2.5 border transition-all ${
        isAgentOpen ? 'right-6 lg:right-[444px]' : 'right-6'
      } ${
        toast.type === 'error'
          ? 'bg-red-600 text-white border-red-700'
          : 'bg-[#0F172A] text-white border-slate-700'
      }`}
    >
      {toast.type === 'error' ? (
        <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0" />
      ) : (
        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
      )}
      <span>{toast.msg}</span>
      <button onClick={onDismiss} className="ml-2 opacity-70 hover:opacity-100">
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
