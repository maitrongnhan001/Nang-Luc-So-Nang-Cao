import React, { useState, useEffect } from 'react';
import { X, BookOpen } from 'lucide-react';
import { DepartmentItem, SubjectItem } from '../../api/client';

export interface SubjectFormState {
  subjectCode: string;
  subjectName: string;
  credits: number;
  deptId: number;
  description: string;
}

interface SubjectModalProps {
  open: boolean;
  editingSubject: SubjectItem | null;
  initialValues?: Partial<SubjectFormState> | null;
  departments: DepartmentItem[];
  onClose: () => void;
  onSubmit: (form: SubjectFormState) => Promise<void> | void;
}

export function SubjectModal({
  open,
  editingSubject,
  initialValues,
  departments,
  onClose,
  onSubmit,
}: SubjectModalProps) {
  const isEditing = editingSubject !== null;
  const [form, setForm] = useState<SubjectFormState>({
    subjectCode: '',
    subjectName: '',
    credits: 3,
    deptId: departments[0]?.deptId || 1,
    description: '',
  });
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editingSubject) {
      setForm({
        subjectCode: editingSubject.subjectCode,
        subjectName: editingSubject.subjectName,
        credits: editingSubject.credits,
        deptId: editingSubject.deptId,
        description: editingSubject.description || '',
      });
    } else {
      const parsedCredits = Number(initialValues?.credits);
      const parsedDeptId = Number(initialValues?.deptId);
      setForm({
        subjectCode: (initialValues?.subjectCode || '').toUpperCase(),
        subjectName: initialValues?.subjectName || '',
        credits:
          Number.isFinite(parsedCredits) && parsedCredits >= 1 && parsedCredits <= 10
            ? parsedCredits
            : 3,
        deptId:
          Number.isFinite(parsedDeptId) && parsedDeptId > 0
            ? parsedDeptId
            : departments[0]?.deptId || 1,
        description: initialValues?.description || '',
      });
    }
  }, [open, editingSubject, initialValues, departments]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await onSubmit(form);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-[#0F172A]/40 backdrop-blur-[2px] flex items-center justify-center p-4 z-[60]">
      <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-xl max-w-lg w-full overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E2E8F0] flex items-center justify-between bg-[#F8FAFC]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center">
              <BookOpen className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#0F172A]">
                {isEditing
                  ? `Cập nhật Học phần ${editingSubject.subjectCode}`
                  : 'Thêm Học phần Mới'}
              </h3>
              <p className="text-xs text-[#64748B]">
                Danh mục học phần độc lập với năm học &amp; học kỳ
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-[#64748B] hover:text-[#0F172A] p-1 rounded-lg hover:bg-[#E2E8F0]/50 transition-colors"
            aria-label="Đóng"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1">
                Mã Học phần <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                maxLength={20}
                disabled={isEditing}
                value={form.subjectCode}
                onChange={(e) => setForm({ ...form, subjectCode: e.target.value.toUpperCase() })}
                placeholder="VD: CS403"
                className="w-full px-3 py-2 border border-[#CBD5E1] rounded-lg text-sm font-mono uppercase focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB] disabled:bg-[#F1F5F9] disabled:text-[#64748B]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1">
                Số tín chỉ <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                required
                min={1}
                max={10}
                disabled={isEditing}
                value={form.credits}
                onChange={(e) => setForm({ ...form, credits: Number(e.target.value) || 1 })}
                className="w-full px-3 py-2 border border-[#CBD5E1] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB] disabled:bg-[#F1F5F9] disabled:text-[#64748B]"
              />
              {isEditing && (
                <span className="text-[11px] text-[#64748B]">
                  Không thể thay đổi số tín chỉ sau khi tạo
                </span>
              )}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1">
              Tên Học phần <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              value={form.subjectName}
              onChange={(e) => setForm({ ...form, subjectName: e.target.value })}
              placeholder="VD: Cơ sở dữ liệu phân tán"
              className="w-full px-3 py-2 border border-[#CBD5E1] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1">
              Khoa quản lý <span className="text-red-500">*</span>
            </label>
            <select
              required
              value={form.deptId}
              onChange={(e) => setForm({ ...form, deptId: Number(e.target.value) })}
              className="w-full px-3 py-2 border border-[#CBD5E1] rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB]"
            >
              {departments.map((d) => (
                <option key={d.deptId} value={d.deptId}>
                  {d.deptName}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1">
              Mô tả / Ghi chú
            </label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Mô tả tóm tắt nội dung học phần..."
              className="w-full px-3 py-2 border border-[#CBD5E1] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB]"
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2 border-t border-[#E2E8F0]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-[#475569] bg-white border border-[#CBD5E1] rounded-lg hover:bg-[#F8FAFC] transition-colors"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg shadow-xs disabled:opacity-50 transition-colors"
            >
              {submitting ? 'Đang lưu...' : isEditing ? 'Lưu thay đổi' : 'Tạo Học phần'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
