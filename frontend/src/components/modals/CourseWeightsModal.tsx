import React from 'react';
import { AlertTriangle, CheckCircle2, Loader2, Percent, Sliders, X } from 'lucide-react';
import { CourseItem } from '../../api/client';
import {
  preventNonIntegerKeyDown,
  sanitizeIntegerInput,
  validateWeightInputs,
} from '../../utils/formatters';

export interface WeightFormState {
  midtermWeight: string;
  finalWeight: string;
}

interface CourseWeightsModalProps {
  course: CourseItem | null;
  weightForm: WeightFormState;
  onFormChange: (form: WeightFormState) => void;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
}

export function CourseWeightsModal({
  course,
  weightForm,
  onFormChange,
  isSubmitting,
  onClose,
  onSubmit,
}: CourseWeightsModalProps) {
  if (!course) return null;

  const weightCheck = validateWeightInputs(weightForm.midtermWeight, weightForm.finalWeight);

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
      <form
        onSubmit={onSubmit}
        className="bg-white rounded-2xl border border-[#E2E8F0] p-6 w-full max-w-md space-y-4 shadow-xl"
      >
        <div className="flex items-start justify-between border-b border-[#E2E8F0] pb-3">
          <div>
            <h3 className="text-lg font-bold text-[#0F172A] flex items-center gap-2">
              <Sliders className="w-5 h-5 text-[#2563EB]" />
              <span>Cấu hình tỉ lệ điểm học phần</span>
            </h3>
            <p className="text-xs text-[#64748B] mt-0.5">
              Áp dụng cho học phần: <strong className="text-[#0F172A]">{course.courseId}</strong> —{' '}
              {course.courseName}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-slate-100 text-[#64748B]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl text-xs text-blue-800 space-y-1">
          <p className="font-semibold flex items-center gap-1.5">
            <Percent className="w-4 h-4 text-blue-600 shrink-0" />
            <span>Quy định tỉ lệ điểm áp dụng chung:</span>
          </p>
          <ul className="list-disc pl-4 space-y-0.5 text-blue-700">
            <li>Tỉ lệ này áp dụng đồng bộ cho tất cả sinh viên đăng ký học phần.</li>
            <li>Chỉ nhập số nguyên không âm (≥ 0%, không nhập số thập phân).</li>
            <li>Tỉ lệ giữa kỳ và cuối kỳ nằm trong khoảng 0% – 100%.</li>
            <li>Tổng tỉ lệ giữa kỳ và cuối kỳ phải bằng đúng 100%.</li>
            <li>
              Khi lưu, hệ thống tự động tính lại điểm tổng kết và xếp loại cho toàn bộ sinh viên (cả điểm Nháp và Đã lưu), đồng thời cập nhật GPA từ các điểm Đã lưu.
            </li>
          </ul>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-[#475569] mb-1">
              Tỉ lệ giữa kỳ (%)
            </label>
            <div className="relative">
              <input
                type="number"
                inputMode="numeric"
                step="1"
                min="0"
                max="100"
                required
                value={weightForm.midtermWeight}
                onKeyDown={preventNonIntegerKeyDown}
                onChange={(e) =>
                  onFormChange({
                    ...weightForm,
                    midtermWeight: sanitizeIntegerInput(e.target.value),
                  })
                }
                className="w-full border border-[#E2E8F0] rounded-lg px-3 py-2 pr-7 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium"
                placeholder="VD: 40"
              />
              <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-[#64748B] font-semibold">
                %
              </span>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#475569] mb-1">
              Tỉ lệ cuối kỳ (%)
            </label>
            <div className="relative">
              <input
                type="number"
                inputMode="numeric"
                step="1"
                min="0"
                max="100"
                required
                value={weightForm.finalWeight}
                onKeyDown={preventNonIntegerKeyDown}
                onChange={(e) =>
                  onFormChange({
                    ...weightForm,
                    finalWeight: sanitizeIntegerInput(e.target.value),
                  })
                }
                className="w-full border border-[#E2E8F0] rounded-lg px-3 py-2 pr-7 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium"
                placeholder="VD: 60"
              />
              <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-[#64748B] font-semibold">
                %
              </span>
            </div>
          </div>
        </div>

        {!weightCheck.valid ? (
          <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
            <span>{weightCheck.error}</span>
          </div>
        ) : (
          <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-700 flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
            <span>
              Tỉ lệ hợp lệ: Giữa kỳ {weightCheck.mw}% + Cuối kỳ {weightCheck.fw}% = 100%
            </span>
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2 border-t border-[#E2E8F0]">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-sm bg-slate-100 hover:bg-slate-200 text-[#475569] font-medium transition-colors"
          >
            Huỷ
          </button>
          <button
            type="submit"
            disabled={isSubmitting || !weightCheck.valid}
            className="px-4 py-2 rounded-lg text-sm font-semibold bg-[#2563EB] text-white hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors inline-flex items-center gap-1.5"
          >
            {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>Lưu tỉ lệ học phần</span>
          </button>
        </div>
      </form>
    </div>
  );
}
