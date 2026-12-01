import React from 'react';
import { X } from 'lucide-react';

export interface AcademicYearFormState {
  name: string;
  startYear: number;
  endYear: number;
}

interface AcademicYearModalProps {
  isOpen: boolean;
  yearForm: AcademicYearFormState;
  onFormChange: (form: AcademicYearFormState) => void;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
}

export function AcademicYearModal({
  isOpen,
  yearForm,
  onFormChange,
  onClose,
  onSubmit,
}: AcademicYearModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[60] bg-black/40 flex items-center justify-center p-4">
      <form
        onSubmit={onSubmit}
        className="bg-white rounded-2xl border border-[#E2E8F0] p-6 w-full max-w-md space-y-4 shadow-xl"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-bold text-[#0F172A]">Tạo năm học mới</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-100 text-[#64748B] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-[#475569] mb-1">Năm bắt đầu</label>
            <input
              type="number"
              required
              value={yearForm.startYear}
              onChange={(e) => {
                const start = Number(e.target.value);
                const end = Number.isFinite(start) ? start + 1 : yearForm.endYear;
                onFormChange({
                  startYear: start,
                  endYear: end,
                  name: `${start} - ${end}`,
                });
              }}
              className="w-full border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#475569] mb-1">Năm kết thúc</label>
            <input
              type="number"
              required
              value={yearForm.endYear}
              onChange={(e) => {
                const end = Number(e.target.value);
                onFormChange({
                  ...yearForm,
                  endYear: end,
                  name: `${yearForm.startYear} - ${end}`,
                });
              }}
              className="w-full border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#475569] mb-1">Tên năm học</label>
          <input
            type="text"
            required
            value={yearForm.name}
            onChange={(e) => onFormChange({ ...yearForm, name: e.target.value })}
            placeholder="VD: 2025 - 2026"
            className="w-full border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm"
          />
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
            className="px-4 py-2 rounded-lg text-sm font-semibold bg-[#2563EB] text-white hover:bg-blue-700"
          >
            Tạo năm học
          </button>
        </div>
      </form>
    </div>
  );
}
