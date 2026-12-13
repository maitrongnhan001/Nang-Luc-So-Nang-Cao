import React from 'react';
import { Loader2 } from 'lucide-react';
import { DepartmentItem, StudentItem } from '../../api/client';

export interface StudentFormState {
  studentId: string;
  fullName: string;
  dob: string;
  gender: 'MALE' | 'FEMALE';
  deptId: number;
  academicStatus: 'ACTIVE' | 'ON_LEAVE' | 'GRADUATED';
}

interface StudentModalProps {
  isOpen: boolean;
  editingStudent: StudentItem | null;
  studentForm: StudentFormState;
  onFormChange: (form: StudentFormState) => void;
  departments: DepartmentItem[];
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
}

export function StudentModal({
  isOpen,
  editingStudent,
  studentForm,
  onFormChange,
  departments,
  isSubmitting,
  onClose,
  onSubmit,
}: StudentModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[60] bg-black/40 flex items-center justify-center p-4">
      <form
        onSubmit={onSubmit}
        className="bg-white rounded-2xl border border-[#E2E8F0] p-6 w-full max-w-md space-y-4 shadow-xl"
      >
        <h3 className="text-lg font-bold text-[#0F172A]">
          {editingStudent ? 'Cập nhật hồ sơ sinh viên' : 'Thêm sinh viên mới'}
        </h3>

        <div>
          <label className="block text-xs font-semibold text-[#475569] mb-1">
            Mã sinh viên {!editingStudent && '(Tự động cấp phát)'}
          </label>
          <input
            type="text"
            readOnly
            disabled
            value={studentForm.studentId}
            className="w-full border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm bg-slate-100 text-[#475569] font-semibold cursor-not-allowed"
          />
          {!editingStudent && (
            <p className="text-[11px] text-[#64748B] mt-1">
              Hệ thống tự động sinh mã duy nhất không trùng lặp và tạo bản ghi điểm học phần.
            </p>
          )}
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#475569] mb-1">Họ và tên</label>
          <input
            type="text"
            required
            value={studentForm.fullName}
            onChange={(e) => onFormChange({ ...studentForm, fullName: e.target.value })}
            placeholder="VD: Nguyễn Văn Bình"
            className="w-full border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-[#475569] mb-1">Ngày sinh</label>
            <input
              type="date"
              required
              value={studentForm.dob}
              onChange={(e) => onFormChange({ ...studentForm, dob: e.target.value })}
              className="w-full border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#475569] mb-1">Giới tính</label>
            <select
              value={studentForm.gender}
              onChange={(e) =>
                onFormChange({ ...studentForm, gender: e.target.value as 'MALE' | 'FEMALE' })
              }
              className="w-full border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm"
            >
              <option value="FEMALE">Nữ</option>
              <option value="MALE">Nam</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-[#475569] mb-1">Khoa</label>
            <select
              value={studentForm.deptId}
              onChange={(e) => onFormChange({ ...studentForm, deptId: Number(e.target.value) })}
              className="w-full border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm"
            >
              {departments.map((d) => (
                <option key={d.deptId} value={d.deptId}>
                  {d.deptName}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#475569] mb-1">Trạng thái</label>
            <select
              value={studentForm.academicStatus}
              onChange={(e) =>
                onFormChange({
                  ...studentForm,
                  academicStatus: e.target.value as 'ACTIVE' | 'ON_LEAVE' | 'GRADUATED',
                })
              }
              className="w-full border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm"
            >
              <option value="ACTIVE">Đang học</option>
              <option value="ON_LEAVE">Bảo lưu</option>
              <option
                value="GRADUATED"
                disabled={
                  editingStudent?.gpa === null ||
                  editingStudent?.gpa === undefined ||
                  Number.isNaN(Number(editingStudent?.gpa))
                }
              >
                Tốt nghiệp
              </option>
            </select>
            {(editingStudent?.gpa === null ||
              editingStudent?.gpa === undefined ||
              Number.isNaN(Number(editingStudent?.gpa))) && (
              <p className="mt-1 text-[11px] text-amber-700">
                Chỉ được chọn Tốt nghiệp khi sinh viên đã có GPA.
              </p>
            )}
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
            <span>Lưu sinh viên</span>
          </button>
        </div>
      </form>
    </div>
  );
}
