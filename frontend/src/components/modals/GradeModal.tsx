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
  gradeForm: GradeFormState;
  onFormChange: (form: GradeFormState) => void;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
}

export function GradeModal({
  editingGrade,
  gradeForm,
  onFormChange,
  isSubmitting,
  onClose,
  onSubmit,
}: GradeModalProps) {
  if (!editingGrade) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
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

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-[#475569] mb-1">Giữa kỳ (40%)</label>
            <input
              type="number"
              step="0.1"
              min="0"
              max="10"
              required
              value={gradeForm.midtermScore}
              onChange={(e) => onFormChange({ ...gradeForm, midtermScore: e.target.value })}
              className="w-full border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#475569] mb-1">Cuối kỳ (60%)</label>
            <input
              type="number"
              step="0.1"
              min="0"
              max="10"
              required
              value={gradeForm.finalScore}
              onChange={(e) => onFormChange({ ...gradeForm, finalScore: e.target.value })}
              className="w-full border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="p-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-between text-xs">
          <span className="text-[#64748B]">Điểm tổng kết dự kiến:</span>
          <strong className="text-sm text-[#2563EB]">
            {(
              Number(gradeForm.midtermScore || 0) * 0.4 +
              Number(gradeForm.finalScore || 0) * 0.6
            ).toFixed(1)}
          </strong>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#475569] mb-1">Trạng thái</label>
          <select
            value={gradeForm.gradeStatus}
            onChange={(e) =>
              onFormChange({ ...gradeForm, gradeStatus: e.target.value as 'SAVED' | 'DRAFT' })
            }
            className="w-full border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm"
          >
            <option value="SAVED">Đã lưu chính thức (SAVED)</option>
            <option value="DRAFT">Bản nháp (DRAFT)</option>
          </select>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-sm bg-slate-100 hover:bg-slate-200"
          >
            Huỷ
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="px-4 py-2 rounded-lg text-sm font-semibold bg-[#2563EB] text-white hover:bg-blue-700 disabled:opacity-60 inline-flex items-center gap-1.5"
          >
            {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>Lưu điểm</span>
          </button>
        </div>
      </form>
    </div>
  );
}
