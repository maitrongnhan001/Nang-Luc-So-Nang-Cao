import { Loader2 } from 'lucide-react';

interface LoadingOverlayProps {
  isLoading: boolean;
  label?: string;
}

/**
 * Full-screen loading overlay displayed during background data synchronization
 * so page layouts remain stable without shifting content.
 */
export function LoadingOverlay({
  isLoading,
  label = 'Đang tải dữ liệu...',
}: LoadingOverlayProps) {
  if (!isLoading) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      className="fixed inset-0 z-[70] bg-slate-900/35 backdrop-blur-[2px] flex items-center justify-center p-4"
    >
      <div className="bg-white border border-[#E2E8F0] rounded-2xl shadow-2xl px-6 py-4 flex items-center gap-3">
        <Loader2 className="w-5 h-5 animate-spin text-[#2563EB] shrink-0" />
        <span className="text-sm font-semibold text-[#0F172A]">{label}</span>
      </div>
    </div>
  );
}
