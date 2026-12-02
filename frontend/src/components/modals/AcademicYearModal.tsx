import React from 'react';
import { AlertTriangle, CalendarPlus, Loader2, X } from 'lucide-react';
import { AcademicYearDto } from '../../api/client';

export interface AcademicYearFormState {
  name: string;
  startYear: number;
  endYear: number;
}

interface AcademicYearModalProps {
  isOpen: boolean;
  yearForm: AcademicYearFormState;
  existingYears: AcademicYearDto[];
  isSubmitting?: boolean;
  onFormChange: (form: AcademicYearFormState) => void;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
}

export function AcademicYearModal({
  isOpen,
  yearForm,
  existingYears,
  isSubmitting = false,
  onFormChange,
  onClose,
  onSubmit,
}: AcademicYearModalProps) {
  if (!isOpen) return null;

  const trimmedName = yearForm.name.trim();
  const compactName = trimmedName.replace(/\s+/g, '').toLowerCase();

  let validationError: string | null = null;
  if (!trimmedName) {
    validationError = 'Tên năm học không được để trống.';
  } else if (
    !Number.isInteger(yearForm.startYear) ||
    !Number.isInteger(yearForm.endYear) ||
    yearForm.startYear < 2000 ||
    yearForm.endYear > 2100
  ) {
    validationError = 'Năm bắt đầu và kết thúc phải nằm trong khoảng 2000 - 2100.';
  } else if (yearForm.endYear <= yearForm.startYear) {
    validationError = 'Năm kết thúc phải lớn hơn năm bắt đầu.';
  } else {
    const duplicate = existingYears.find(
      (y) =>
        y.name.replace(/\s+/g, '').toLowerCase() === compactName ||
        (y.startYear === yearForm.startYear && y.endYear === yearForm.endYear)
    );
    if (duplicate) {
      validationError = `Năm học "${duplicate.name}" (${duplicate.startYear} - ${duplicate.endYear}) đã tồn tại trong hệ thống!`;
    }
  }

  return (
    <div className="fixed inset-0 z-[60] bg-black/40 flex items-center justify-center p-4">
      <form
        onSubmit={onSubmit}
        className="bg-white rounded-2xl border border-[#E2E8F0] p-6 w-full max-w-md space-y-4 shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
          <div className="flex items-center gap-2">
            <CalendarPlus className="w-5 h-5 text-[#2563EB]" />
            <h3 className="text-lg font-bold text-[#0F172A]">Tạo năm học mới</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-100 text-[#64748B] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-[#64748B]">
          Hệ thống sẽ tự động khởi tạo mặc định <strong>HK1</strong> và <strong>HK2</strong> cho năm học mới.
        </p>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-[#475569] mb-1">Năm bắt đầu</label>
            <input
              type="number"
              min="2000"
              max="2099"
              step="1"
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
              className="w-full border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#475569] mb-1">Năm kết thúc</label>
            <input
              type="number"
              min="2001"
              max="2100"
              step="1"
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
              className="w-full border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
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
            placeholder="VD: 2027 - 2028"
            className="w-full border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        {validationError && (
          <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
            <span>{validationError}</span>
          </div>
        )}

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
            disabled={Boolean(validationError) || isSubmitting}
            className="px-4 py-2 rounded-lg text-sm font-semibold bg-[#2563EB] text-white hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors inline-flex items-center gap-1.5"
          >
            {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>Tạo năm học</span>
          </button>
        </div>
      </form>
    </div>
  );
}
