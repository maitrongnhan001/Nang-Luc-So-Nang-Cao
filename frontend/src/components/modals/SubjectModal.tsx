import React, { useState, useEffect } from 'react';
import { X, GitBranch, AlertCircle } from 'lucide-react';
import { DepartmentItem, SubjectItem } from '../../api/client';

export interface SubjectFormState {
  subjectCode: string;
  newCourseCode: string;
  subjectName: string;
  credits: number;
  deptId: number;
  midtermWeight: number;
  finalWeight: number;
  description: string;
}

interface SubjectModalProps {
  open: boolean;
  editingSubject: SubjectItem | null;
  departments: DepartmentItem[];
  onClose: () => void;
  onSubmit: (form: SubjectFormState) => Promise<void> | void;
}

export function SubjectModal({
  open,
  editingSubject,
  departments,
  onClose,
  onSubmit,
}: SubjectModalProps) {
  const isEditing = editingSubject !== null;
  const [form, setForm] = useState<SubjectFormState>({
    subjectCode: '',
    newCourseCode: '',
    subjectName: '',
    credits: 3,
    deptId: departments[0]?.deptId || 1,
    midtermWeight: 40,
    finalWeight: 60,
    description: '',
  });
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editingSubject) {
      const nextVersion = editingSubject.version + 1;
      const suggestedCourseCode = `${editingSubject.subjectCode}_V${nextVersion}`.slice(0, 20);
      setForm({
        subjectCode: editingSubject.subjectCode,
        newCourseCode: suggestedCourseCode,
        subjectName: editingSubject.subjectName,
        credits: editingSubject.credits,
        deptId: editingSubject.deptId,
        midtermWeight: editingSubject.midtermWeight,
        finalWeight: editingSubject.finalWeight,
        description: editingSubject.description || '',
      });
    } else {
      setForm({
        subjectCode: '',
        newCourseCode: '',
        subjectName: '',
        credits: 3,
        deptId: departments[0]?.deptId || 1,
        midtermWeight: 40,
        finalWeight: 60,
        description: '',
      });
    }
  }, [open, editingSubject, departments]);

  if (!open) return null;

  const handleMidtermChange = (value: number) => {
    const clamped = Math.max(0, Math.min(60, Number.isNaN(value) ? 0 : value));
    setForm((prev) => ({ ...prev, midtermWeight: clamped, finalWeight: 100 - clamped }));
  };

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
    <div className="fixed inset-0 bg-[#0F172A]/40 backdrop-blur-[2px] flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-xl max-w-lg w-full overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E2E8F0] flex items-center justify-between bg-[#F8FAFC]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center">
              <GitBranch className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#0F172A]">
                {isEditing
                  ? `Cập nhật Môn học ${editingSubject.subjectCode} (Tạo Phiên bản v${editingSubject.version + 1})`
                  : 'Thêm Môn học Mới (v1)'}
              </h3>
              <p className="text-xs text-[#64748B]">
                Danh mục môn học độc lập với năm học & học kỳ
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
          {isEditing && (
            <div className="p-3 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] flex items-start gap-2.5 text-xs text-[#92400E]">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#D97706]" />
              <div>
                <p className="font-semibold">Lưu ý bất biến phiên bản (Immutable Versioning)</p>
                <p className="mt-0.5">
                  Phiên bản hiện tại <span className="font-mono font-semibold">v{editingSubject.version}</span>{' '}
                  (Mã HP: <span className="font-mono font-semibold">{editingSubject.courseCode}</span>) sẽ được giữ nguyên để bảo toàn tín chỉ và điểm số của các học phần đã mở trước đó. Hệ thống sẽ tạo phiên bản <span className="font-mono font-semibold">v{editingSubject.version + 1}</span> với mã học phần mới không trùng lặp.
                </p>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1">
                Mã Môn học <span className="text-red-500">*</span>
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

            {isEditing ? (
              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1">
                  Mã Học phần mới (v{editingSubject.version + 1})
                </label>
                <input
                  type="text"
                  required
                  maxLength={20}
                  value={form.newCourseCode}
                  onChange={(e) => setForm({ ...form, newCourseCode: e.target.value.toUpperCase() })}
                  placeholder={`VD: ${editingSubject.subjectCode}_V${editingSubject.version + 1}`}
                  className="w-full px-3 py-2 border border-[#CBD5E1] rounded-lg text-sm font-mono uppercase focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB]"
                />
              </div>
            ) : (
              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1">
                  Số tín chỉ <span className="text-red-500">*</span>
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  max={15}
                  value={form.credits}
                  onChange={(e) => setForm({ ...form, credits: Number(e.target.value) || 1 })}
                  className="w-full px-3 py-2 border border-[#CBD5E1] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB]"
                />
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1">
              Tên Môn học <span className="text-red-500">*</span>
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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

            {isEditing && (
              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1">
                  Số tín chỉ <span className="text-red-500">*</span>
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  max={15}
                  value={form.credits}
                  onChange={(e) => setForm({ ...form, credits: Number(e.target.value) || 1 })}
                  className="w-full px-3 py-2 border border-[#CBD5E1] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB]"
                />
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1">
                Tỉ lệ Quá trình (%)
              </label>
              <input
                type="number"
                min={0}
                max={60}
                value={form.midtermWeight}
                onChange={(e) => handleMidtermChange(Number(e.target.value))}
                className="w-full px-3 py-2 border border-[#CBD5E1] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1">
                Tỉ lệ Cuối kỳ (%)
              </label>
              <input
                type="number"
                readOnly
                value={form.finalWeight}
                className="w-full px-3 py-2 border border-[#CBD5E1] rounded-lg text-sm bg-[#F8FAFC] text-[#64748B]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1">
              Mô tả / Ghi chú phiên bản
            </label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder={
                isEditing
                  ? 'Lý do cập nhật phiên bản (VD: Điều chỉnh số tín chỉ từ 3 lên 4)...'
                  : 'Mô tả tóm tắt nội dung môn học...'
              }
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
              {submitting
                ? 'Đang lưu...'
                : isEditing
                  ? 'Cập nhật và tạo version mới'
                  : 'Tạo Môn học'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
