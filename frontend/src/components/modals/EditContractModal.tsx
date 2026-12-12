import React from 'react';
import { Loader2 } from 'lucide-react';
import { ContractItem } from '../../api/client';
import { formatMoneyInput, formatVnd, parseMoneyInput, preventNonIntegerKeyDown } from '../../utils/formatters';

export interface EditContractFormState {
  tuitionAmount: string;
  scholarshipDeduction: string;
  paidAmount: string;
}

interface EditContractModalProps {
  editingContract: ContractItem | null;
  editContractForm: EditContractFormState;
  onFormChange: (form: EditContractFormState) => void;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
}

export function EditContractModal({
  editingContract,
  editContractForm,
  onFormChange,
  isSubmitting,
  onClose,
  onSubmit,
}: EditContractModalProps) {
  if (!editingContract) return null;

  const tuition = Number(editContractForm.tuitionAmount) || 0;
  const scholarship = Number(editContractForm.scholarshipDeduction) || 0;
  const paid = Number(editContractForm.paidAmount) || 0;
  const amountOverflow = scholarship + paid > tuition;
  const canSubmit = !isSubmitting && !amountOverflow && tuition >= 0 && scholarship >= 0 && paid >= 0;

  return (
    <div className="fixed inset-0 z-[60] bg-black/40 flex items-center justify-center p-4">
      <form
        onSubmit={onSubmit}
        className="bg-white rounded-2xl border border-[#E2E8F0] p-6 w-full max-w-md space-y-4 shadow-xl"
      >
        <h3 className="text-lg font-bold text-[#0F172A]">
          Chỉnh sửa hợp đồng {editingContract.contractCode}
        </h3>
        <p className="text-xs text-[#64748B]">
          Sinh viên: <strong>{editingContract.fullName}</strong> ({editingContract.studentId})
        </p>
        <p className="text-xs text-[#64748B]">
          Học kỳ: <strong>{editingContract.semester}</strong>
          <span className="mx-1.5 text-[#CBD5E1]">•</span>
          Trạng thái thanh toán được hệ thống tự cập nhật theo số tiền và hạn nộp.
        </p>

        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-semibold text-[#475569] mb-1">Tổng học phí</label>
            <input
              type="text"
              inputMode="numeric"
              required
              value={formatMoneyInput(editContractForm.tuitionAmount)}
              onKeyDown={preventNonIntegerKeyDown}
              onChange={(e) =>
                onFormChange({
                  ...editContractForm,
                  tuitionAmount: parseMoneyInput(e.target.value),
                })
              }
              className="w-full border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm text-right tabular-nums"
              placeholder="0"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#475569] mb-1">Miễn giảm</label>
            <input
              type="text"
              inputMode="numeric"
              required
              value={formatMoneyInput(editContractForm.scholarshipDeduction)}
              onKeyDown={preventNonIntegerKeyDown}
              onChange={(e) =>
                onFormChange({
                  ...editContractForm,
                  scholarshipDeduction: parseMoneyInput(e.target.value),
                })
              }
              className="w-full border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm text-right tabular-nums"
              placeholder="0"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#475569] mb-1">Đã đóng</label>
            <input
              type="text"
              inputMode="numeric"
              required
              value={formatMoneyInput(editContractForm.paidAmount)}
              onKeyDown={preventNonIntegerKeyDown}
              onChange={(e) =>
                onFormChange({
                  ...editContractForm,
                  paidAmount: parseMoneyInput(e.target.value),
                })
              }
              className="w-full border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm text-right tabular-nums"
              placeholder="0"
            />
          </div>
        </div>

        {amountOverflow && (
          <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-2.5 py-2">
            Đã đóng ({formatVnd(paid)}) + miễn giảm ({formatVnd(scholarship)}) không được lớn hơn tổng
            học phí ({formatVnd(tuition)}).
          </div>
        )}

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
            disabled={!canSubmit}
            className="px-4 py-2 rounded-lg text-sm font-semibold bg-[#2563EB] text-white hover:bg-blue-700 disabled:opacity-60 inline-flex items-center gap-1.5"
          >
            {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>Lưu thay đổi</span>
          </button>
        </div>
      </form>
    </div>
  );
}
