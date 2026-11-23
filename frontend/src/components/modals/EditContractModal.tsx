import React from 'react';
import { Loader2 } from 'lucide-react';
import { ContractItem } from '../../api/client';

export interface EditContractFormState {
  semester: string;
  tuitionAmount: string;
  scholarshipDeduction: string;
  paidAmount: string;
  paymentStatus: 'PAID' | 'PARTIAL' | 'PENDING' | 'OVERDUE';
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

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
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

        <div>
          <label className="block text-xs font-semibold text-[#475569] mb-1">Học kỳ</label>
          <input
            type="text"
            required
            value={editContractForm.semester}
            onChange={(e) => onFormChange({ ...editContractForm, semester: e.target.value })}
            className="w-full border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm"
          />
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-semibold text-[#475569] mb-1">Tổng học phí</label>
            <input
              type="number"
              required
              value={editContractForm.tuitionAmount}
              onChange={(e) =>
                onFormChange({ ...editContractForm, tuitionAmount: e.target.value })
              }
              className="w-full border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#475569] mb-1">Miễn giảm</label>
            <input
              type="number"
              required
              value={editContractForm.scholarshipDeduction}
              onChange={(e) =>
                onFormChange({ ...editContractForm, scholarshipDeduction: e.target.value })
              }
              className="w-full border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#475569] mb-1">Đã đóng</label>
            <input
              type="number"
              required
              value={editContractForm.paidAmount}
              onChange={(e) =>
                onFormChange({ ...editContractForm, paidAmount: e.target.value })
              }
              className="w-full border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#475569] mb-1">
            Trạng thái thanh toán
          </label>
          <select
            value={editContractForm.paymentStatus}
            onChange={(e) =>
              onFormChange({
                ...editContractForm,
                paymentStatus: e.target.value as 'PAID' | 'PARTIAL' | 'PENDING' | 'OVERDUE',
              })
            }
            className="w-full border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm"
          >
            <option value="PAID">Đã thanh toán</option>
            <option value="PARTIAL">Thanh toán một phần</option>
            <option value="PENDING">Chưa thanh toán</option>
            <option value="OVERDUE">Quá hạn</option>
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
            <span>Lưu thay đổi</span>
          </button>
        </div>
      </form>
    </div>
  );
}
