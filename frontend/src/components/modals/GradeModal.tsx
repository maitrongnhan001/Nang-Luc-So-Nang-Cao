import React from 'react';
import { Loader2 } from 'lucide-react';
import { GradeEntryItem } from '../../api/client';

export interface GradeFormState {
  midtermScore: string;
  finalScore: string;
  gradeStatus: 'SAVED' | 'DRAFT';
}

interface GradeModalProps {
  editingGrade: GradeEntryItem | null;
  courseMidtermWeight?: number;
  courseFinalWeight?: number;
  gradeForm: GradeFormState;
  onFormChange: (form: GradeFormState) => void;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
}

export function GradeModal({
  editingGrade,
  courseMidtermWeight,
  courseFinalWeight,
  gradeForm,
  onFormChange,
  isSubmitting,
  onClose,
  onSubmit,
}: GradeModalProps) {
  if (!editingGrade) return null;

  const mw = Number(editingGrade.midtermWeight ?? courseMidtermWeight ?? 40);
  const fw = Number(editingGrade.finalWeight ?? courseFinalWeight ?? 60);

  return (
    <div className="fixed inset-0 z-[60] bg-black/40 flex items-center justify-center p-4">
      <form
        onSubmit={onSubmit}
        className="bg-white rounded-2xl border border-[#E2E8F0] p-6 w-full max-w-md space-y-4 shadow-xl"
      >
        <h3 className="text-lg font-bold text-[#0F172A]">
          Chỉnh sửa điểm: {editingGrade.fullName} ({editingGrade.studentId})
        </h3>
        <p className="text-xs text-[#64748B]">
          Học phần: <strong>{editingGrade.courseId}</strong> — {editingGrade.courseName}
        </p>

        {/* Read-only banner of Course's grade weights */}
        <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl text-xs text-blue-800 flex items-center justify-between">
          <div>
            <span className="font-semibold block text-blue-900">Tỉ lệ tính điểm của học phần:</span>
            <span className="text-blue-700">
              Giữa kỳ <strong>{mw}%</strong> + Cuối kỳ <strong>{fw}%</strong> = 100%
            </span>
          </div>
          <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-blue-100 text-blue-800 border border-blue-200 shrink-0">
            Áp dụng chung
          </span>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-[#475569] mb-1">
              Điểm giữa kỳ (0 - 10)
            </label>
            <input
              type="number"
              step="0.1"
              min="0"
              max="10"
              required
              value={gradeForm.midtermScore}
              onChange={(e) => onFormChange({ ...gradeForm, midtermScore: e.target.value })}
              className="w-full border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium"
              placeholder="VD: 8.0"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#475569] mb-1">
              Điểm cuối kỳ (0 - 10)
            </label>
            <input
              type="number"
              step="0.1"
              min="0"
              max="10"
              required
              value={gradeForm.finalScore}
              onChange={(e) => onFormChange({ ...gradeForm, finalScore: e.target.value })}
              className="w-full border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium"
              placeholder="VD: 8.5"
            />
          </div>
        </div>

        <div className="p-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-between text-xs">
          <span className="text-[#64748B]">Điểm tổng kết dự kiến:</span>
          <strong className="text-sm text-[#2563EB]">
            {(() => {
              const ms = Number(gradeForm.midtermScore);
              const fs = Number(gradeForm.finalScore);
              if (
                gradeForm.midtermScore === '' ||
                gradeForm.finalScore === '' ||
                isNaN(ms) ||
                isNaN(fs)
              ) {
                return '—';
              }
              return ((ms * mw + fs * fw) / 100).toFixed(1);
            })()}
          </strong>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#475569] mb-1">Trạng thái điểm</label>
          <select
            value={gradeForm.gradeStatus}
            onChange={(e) =>
              onFormChange({ ...gradeForm, gradeStatus: e.target.value as 'SAVED' | 'DRAFT' })
            }
            className="w-full border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="DRAFT">Bản nháp (DRAFT)</option>
            <option value="SAVED">Đã lưu chính thức (SAVED)</option>
          </select>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-sm bg-slate-100 hover:bg-slate-200 transition-colors"
          >
            Huỷ
          </button>
          <button
            type="submit"
            disabled={isSubmitting || gradeForm.midtermScore === '' || gradeForm.finalScore === ''}
            className="px-4 py-2 rounded-lg text-sm font-semibold bg-[#2563EB] text-white hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors inline-flex items-center gap-1.5"
          >
            {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>Lưu điểm</span>
          </button>
        </div>
      </form>
    </div>
  );
}
