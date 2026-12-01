import React from 'react';
import { Loader2, Search } from 'lucide-react';
import { AcademicYearDto, StudentItem } from '../../api/client';
import { formatVnd } from '../../utils/formatters';

export interface CreateContractFormState {
  studentId: string;
  semester: string;
  tuitionAmount: string;
  scholarshipDeduction: string;
  paidAmount: string;
}

interface CreateContractModalProps {
  isOpen: boolean;
  contractForm: CreateContractFormState;
  onFormChange: (form: CreateContractFormState) => void;
  contractStudentSearch: string;
  onStudentSearchChange: (value: string) => void;
  showStudentDropdown: boolean;
  onShowStudentDropdownChange: (show: boolean) => void;
  filteredContractStudents: StudentItem[];
  contractYear: string;
  onContractYearChange: (year: string) => void;
  contractHk: string;
  onContractHkChange: (hk: string) => void;
  academicYears: AcademicYearDto[];
  calculatedCredits: number | null;
  isSubmitting: boolean;
  onOpenAddYearModal: () => void;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
}

export function CreateContractModal({
  isOpen,
  contractForm,
  onFormChange,
  contractStudentSearch,
  onStudentSearchChange,
  showStudentDropdown,
  onShowStudentDropdownChange,
  filteredContractStudents,
  contractYear,
  onContractYearChange,
  contractHk,
  onContractHkChange,
  academicYears,
  calculatedCredits,
  isSubmitting,
  onOpenAddYearModal,
  onClose,
  onSubmit,
}: CreateContractModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[60] bg-black/40 flex items-center justify-center p-4">
      <form
        onSubmit={onSubmit}
        className="bg-white rounded-2xl border border-[#E2E8F0] p-6 w-full max-w-md space-y-4 shadow-xl"
      >
        <h3 className="text-lg font-bold text-[#0F172A]">Tạo hợp đồng học phí mới</h3>

        {/* Searchable Student Selector */}
        <div className="relative">
          <label className="block text-xs font-semibold text-[#475569] mb-1">
            Chọn sinh viên (Tìm theo MSSV, Họ tên, Khoa)
          </label>
          <div className="relative">
            <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-2.5" />
            <input
              type="text"
              value={contractStudentSearch}
              onFocus={() => onShowStudentDropdownChange(true)}
              onChange={(e) => {
                onStudentSearchChange(e.target.value);
                onShowStudentDropdownChange(true);
              }}
              placeholder="Gõ để tìm sinh viên..."
              className="w-full pl-9 pr-3 py-2 border border-[#E2E8F0] rounded-lg text-sm"
            />
          </div>

          {contractForm.studentId && (
            <div className="mt-1.5 text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-lg flex items-center justify-between">
              <span>
                Đã chọn: <strong>{contractForm.studentId}</strong>
              </span>
              <button
                type="button"
                onClick={() => {
                  onFormChange({ ...contractForm, studentId: '' });
                  onStudentSearchChange('');
                }}
                className="text-emerald-800 hover:underline"
              >
                Đổi
              </button>
            </div>
          )}

          {showStudentDropdown && (
            <div className="absolute z-20 mt-1 w-full bg-white border border-[#E2E8F0] rounded-xl shadow-lg max-h-48 overflow-y-auto divide-y divide-slate-100">
              {filteredContractStudents.length === 0 ? (
                <div className="p-3 text-xs text-[#64748B] text-center">
                  Không tìm thấy sinh viên phù hợp
                </div>
              ) : (
                filteredContractStudents.map((st) => (
                  <button
                    type="button"
                    key={st.studentId}
                    onClick={() => {
                      onFormChange({ ...contractForm, studentId: st.studentId });
                      onStudentSearchChange(`${st.studentId} — ${st.fullName}`);
                      onShowStudentDropdownChange(false);
                    }}
                    className="w-full text-left px-3 py-2 hover:bg-blue-50 text-xs flex items-center justify-between"
                  >
                    <div>
                      <span className="font-bold text-[#2563EB]">{st.studentId}</span>
                      <span className="mx-1.5 text-[#94A3B8]">•</span>
                      <span className="font-medium text-[#0F172A]">{st.fullName}</span>
                    </div>
                    <span className="text-[#64748B] text-[11px]">{st.deptName}</span>
                  </button>
                ))
              )}
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-semibold text-[#475569]">Năm học</label>
              <button
                type="button"
                onClick={onOpenAddYearModal}
                className="text-[11px] text-[#2563EB] hover:underline font-medium"
              >
                + Tạo năm học
              </button>
            </div>
            <select
              value={contractYear}
              onChange={(e) => onContractYearChange(e.target.value)}
              className="w-full border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm bg-white"
            >
              {academicYears.length > 0 ? (
                academicYears.map((y) => (
                  <option key={y.id} value={y.name}>
                    {y.name}
                  </option>
                ))
              ) : (
                <>
                  <option value="2024 - 2025">2024 - 2025</option>
                  <option value="2023 - 2024">2023 - 2024</option>
                  <option value="2025 - 2026">2025 - 2026</option>
                </>
              )}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#475569] mb-1">Học kỳ</label>
            <select
              value={contractHk}
              onChange={(e) => onContractHkChange(e.target.value)}
              className="w-full border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm bg-white"
            >
              <option value="HK1">Học kỳ 1 (HK1)</option>
              <option value="HK2">Học kỳ 2 (HK2)</option>
            </select>
          </div>
        </div>

        {calculatedCredits !== null && (
          <div className="p-2.5 rounded-lg bg-blue-50 border border-blue-200 text-xs text-blue-800 flex items-center justify-between">
            <span>
              💡 Học kỳ <strong>{contractYear} {contractHk}</strong>: Sinh viên học{' '}
              <strong>{calculatedCredits} tín chỉ</strong>
            </span>
            <span className="font-bold">{formatVnd(Number(contractForm.tuitionAmount))}</span>
          </div>
        )}

        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-semibold text-[#475569] mb-1">Tổng học phí</label>
            <input
              type="number"
              required
              value={contractForm.tuitionAmount}
              onChange={(e) => onFormChange({ ...contractForm, tuitionAmount: e.target.value })}
              className="w-full border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#475569] mb-1">Miễn giảm</label>
            <input
              type="number"
              required
              value={contractForm.scholarshipDeduction}
              onChange={(e) =>
                onFormChange({ ...contractForm, scholarshipDeduction: e.target.value })
              }
              className="w-full border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#475569] mb-1">Đã đóng</label>
            <input
              type="number"
              required
              value={contractForm.paidAmount}
              onChange={(e) => onFormChange({ ...contractForm, paidAmount: e.target.value })}
              className="w-full border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm"
            />
          </div>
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
            <span>Tạo hợp đồng</span>
          </button>
        </div>
      </form>
    </div>
  );
}
