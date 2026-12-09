import React from 'react';
import { AlertTriangle, Calendar, CheckCircle2, Loader2, Sliders, X } from 'lucide-react';
import { DepartmentItem } from '../../api/client';
import {
  preventNonIntegerKeyDown,
  sanitizeIntegerInput,
  validateWeightInputs,
} from '../../utils/formatters';
import { formatSemesterWindowLabel } from '../../utils/semesterCalendar';

export interface CourseFormState {
  courseId: string;
  courseName: string;
  deptId: number;
  credits: number;
  semester: string;
  lecturerName: string;
  registrationStartDate: string;
  startDate: string;
  endDate: string;
  midtermWeight: string;
  finalWeight: string;
}

export interface AvailableCourseSemesterOption {
  value: string;
  label: string;
  defaultRegStart: string;
  defaultStart: string;
  defaultEnd: string;
}

interface AddCourseModalProps {
  isOpen: boolean;
  courseForm: CourseFormState;
  onFormChange: (form: CourseFormState) => void;
  departments: DepartmentItem[];
  availableCourseSemesters: AvailableCourseSemesterOption[];
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
}

export function AddCourseModal({
  isOpen,
  courseForm,
  onFormChange,
  departments,
  availableCourseSemesters,
  isSubmitting,
  onClose,
  onSubmit,
}: AddCourseModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[60] bg-black/40 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl space-y-4 max-h-[90vh] overflow-y-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
        <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
          <div>
            <h3 className="text-lg font-bold text-[#0F172A]">Thêm học phần mới</h3>
            <p className="text-xs text-[#64748B]">
              Khởi tạo môn học và thiết lập thời gian đăng ký &amp; học tập
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-100 text-[#64748B] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={onSubmit} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#475569] mb-1">
                Mã học phần
              </label>
              <input
                type="text"
                value={courseForm.courseId}
                onChange={(e) =>
                  onFormChange({ ...courseForm, courseId: e.target.value.toUpperCase() })
                }
                placeholder="VD: CS502 (để trống tự tạo)"
                className="w-full border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm bg-white"
              />
              <span className="text-[11px] text-[#94A3B8]">
                Để trống để hệ thống tự cấp phát mã
              </span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#475569] mb-1">
                Khoa / Ngành *
              </label>
              <select
                value={courseForm.deptId}
                onChange={(e) => onFormChange({ ...courseForm, deptId: Number(e.target.value) })}
                className="w-full border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm bg-white"
              >
                {departments.map((d) => (
                  <option key={d.deptId} value={d.deptId}>
                    {d.deptName}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#475569] mb-1">
              Tên học phần *
            </label>
            <input
              type="text"
              required
              value={courseForm.courseName}
              onChange={(e) => onFormChange({ ...courseForm, courseName: e.target.value })}
              placeholder="VD: Trí tuệ nhân tạo nâng cao"
              className="w-full border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm bg-white"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#475569] mb-1">
                Số tín chỉ *
              </label>
              <input
                type="number"
                min="1"
                max="10"
                required
                value={courseForm.credits}
                onChange={(e) => onFormChange({ ...courseForm, credits: Number(e.target.value) })}
                className="w-full border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#475569] mb-1">
                Giảng viên phụ trách
              </label>
              <input
                type="text"
                value={courseForm.lecturerName}
                onChange={(e) => onFormChange({ ...courseForm, lecturerName: e.target.value })}
                placeholder="VD: TS. Nguyễn Văn An"
                className="w-full border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm bg-white"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#475569] mb-1">
              Học kỳ áp dụng (Chỉ hiển thị kỳ đang hoặc sắp tới) *
            </label>
            <select
              value={courseForm.semester}
              onChange={(e) => {
                const chosen = availableCourseSemesters.find((s) => s.value === e.target.value);
                onFormChange({
                  ...courseForm,
                  semester: e.target.value,
                  registrationStartDate: chosen
                    ? chosen.defaultStart
                    : courseForm.registrationStartDate,
                  startDate: chosen ? chosen.defaultStart : courseForm.startDate,
                  endDate: chosen ? chosen.defaultEnd : courseForm.endDate,
                });
              }}
              className="w-full border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm bg-white font-medium text-[#2563EB]"
            >
              {availableCourseSemesters.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
            <span className="text-[11px] text-[#64748B]">
              Quy định: Không cho phép chọn học kỳ đã kết thúc hoặc còn cách thời gian kết thúc ≤ 2
              tháng.
            </span>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-3">
            <div className="text-xs font-bold text-[#1E293B] flex items-center gap-1.5">
              <Calendar className="w-4 h-4 text-[#2563EB]" />
              <span>Thời gian học &amp; Đăng ký</span>
            </div>
            <div className="text-[11px] text-blue-800 bg-blue-50 p-2.5 rounded-lg border border-blue-200 space-y-1.5">
              <div className="font-semibold text-blue-900">Khung thời gian học kỳ</div>
              <ul className="list-disc pl-4 space-y-1">
                <li>
                  Ngày bắt đầu nằm trong HK:{' '}
                  <strong>{formatSemesterWindowLabel(courseForm.semester)}</strong>
                </li>
                <li>Ngày kết thúc được phép lấn sang năm sau.</li>
                <li>Mở đăng ký = ngày bắt đầu HK (tự điền, không chỉnh tay).</li>
              </ul>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
              <div>
                <label className="block text-[11px] font-medium text-[#475569] mb-1">
                  Mở đăng ký (theo HK)
                </label>
                <input
                  type="date"
                  disabled
                  value={courseForm.registrationStartDate}
                  className="w-full border border-[#E2E8F0] rounded-lg px-2 py-1.5 text-xs bg-slate-100 text-[#64748B] cursor-not-allowed"
                  title="Tự lấy theo ngày bắt đầu học kỳ"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[#475569] mb-1">
                  Ngày bắt đầu *
                </label>
                <input
                  type="date"
                  required
                  value={courseForm.startDate}
                  onChange={(e) => onFormChange({ ...courseForm, startDate: e.target.value })}
                  className="w-full border border-[#E2E8F0] rounded-lg px-2 py-1.5 text-xs bg-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[#475569] mb-1">
                  Ngày kết thúc *
                </label>
                <input
                  type="date"
                  required
                  value={courseForm.endDate}
                  onChange={(e) => onFormChange({ ...courseForm, endDate: e.target.value })}
                  className="w-full border border-[#E2E8F0] rounded-lg px-2 py-1.5 text-xs bg-white"
                />
              </div>
            </div>
            <div className="text-[11px] text-amber-800 bg-amber-50 p-2.5 rounded-lg border border-amber-200 space-y-1.5">
              <div className="flex items-center gap-1.5 font-semibold text-amber-900">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-amber-600" />
                <span>Quy định học phần</span>
              </div>
              <ul className="list-disc pl-4 space-y-1 text-amber-800">
                <li>Ngày kết thúc phải sau ngày bắt đầu ít nhất 1 tháng.</li>
                <li>Sau 2 tuần kể từ ngày bắt đầu môn học thì không còn đăng ký được.</li>
                <li>
                  Tới ngày bắt đầu mà <strong>chưa phân công giảng viên</strong> → học phần tự động{' '}
                  <strong>HỦY</strong>.
                </li>
                <li>
                  Sau 2 tuần mà còn <strong>dưới 5 sinh viên</strong> → học phần tự động{' '}
                  <strong>HỦY</strong>.
                </li>
              </ul>
            </div>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-3">
            <div className="text-xs font-bold text-[#1E293B] flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <Sliders className="w-4 h-4 text-[#2563EB]" />
                <span>Tỉ lệ tính điểm học phần</span>
              </div>
              <span className="text-[11px] text-[#64748B]">Mặc định: 40% - 60% (số nguyên)</span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-[#475569] mb-1">
                  Điểm giữa kỳ (%)
                </label>
                <div className="relative">
                  <input
                    type="number"
                    inputMode="numeric"
                    step="1"
                    min="0"
                    max="100"
                    required
                    value={courseForm.midtermWeight}
                    onKeyDown={preventNonIntegerKeyDown}
                    onChange={(e) =>
                      onFormChange({
                        ...courseForm,
                        midtermWeight: sanitizeIntegerInput(e.target.value),
                      })
                    }
                    className="w-full border border-[#E2E8F0] rounded-lg px-2.5 py-1.5 pr-7 text-xs bg-white font-medium"
                    placeholder="VD: 40"
                  />
                  <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-[#64748B] font-semibold">
                    %
                  </span>
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[#475569] mb-1">
                  Điểm cuối kỳ (%)
                </label>
                <div className="relative">
                  <input
                    type="number"
                    inputMode="numeric"
                    step="1"
                    min="0"
                    max="100"
                    required
                    value={courseForm.finalWeight}
                    onKeyDown={preventNonIntegerKeyDown}
                    onChange={(e) =>
                      onFormChange({
                        ...courseForm,
                        finalWeight: sanitizeIntegerInput(e.target.value),
                      })
                    }
                    className="w-full border border-[#E2E8F0] rounded-lg px-2.5 py-1.5 pr-7 text-xs bg-white font-medium"
                    placeholder="VD: 60"
                  />
                  <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-[#64748B] font-semibold">
                    %
                  </span>
                </div>
              </div>
            </div>
            {(() => {
              const check = validateWeightInputs(courseForm.midtermWeight, courseForm.finalWeight);
              if (!check.valid) {
                return (
                  <div className="text-[11px] text-rose-700 bg-rose-50 p-2 rounded-lg border border-rose-200 flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-rose-600" />
                    <span>{check.error}</span>
                  </div>
                );
              }
              return (
                <div className="text-[11px] text-emerald-700 bg-emerald-50 p-2 rounded-lg border border-emerald-200 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-600" />
                  <span>
                    Tỉ lệ hợp lệ: Giữa kỳ {check.mw}% + Cuối kỳ {check.fw}% = 100%
                  </span>
                </div>
              );
            })()}
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-[#E2E8F0]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-sm bg-slate-100 hover:bg-slate-200 text-[#475569] font-medium"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={
                isSubmitting ||
                !validateWeightInputs(courseForm.midtermWeight, courseForm.finalWeight).valid
              }
              className="px-4 py-2 rounded-lg text-sm font-semibold bg-[#2563EB] text-white hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1.5"
            >
              {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>Lưu học phần</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
