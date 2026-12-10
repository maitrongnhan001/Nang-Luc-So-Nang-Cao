import React, { useEffect, useState } from 'react';
import { Loader2, ShieldCheck, X } from 'lucide-react';
import { UserItem } from '../../api/client';

export interface UserFormState {
  username: string;
  fullName: string;
  email: string;
  password: string;
  status: 'ACTIVE' | 'LOCKED';
}

interface UserModalProps {
  open: boolean;
  editingUser: UserItem | null;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (form: UserFormState) => Promise<void> | void;
}

export function UserModal({
  open,
  editingUser,
  isSubmitting,
  onClose,
  onSubmit,
}: UserModalProps) {
  const isEditing = editingUser !== null;
  const [form, setForm] = useState<UserFormState>({
    username: '',
    fullName: '',
    email: '',
    password: '',
    status: 'ACTIVE',
  });

  useEffect(() => {
    if (!open) return;
    if (editingUser) {
      setForm({
        username: editingUser.username,
        fullName: editingUser.fullName,
        email: editingUser.email || '',
        password: '',
        status: editingUser.status === 'LOCKED' ? 'LOCKED' : 'ACTIVE',
      });
    } else {
      setForm({
        username: '',
        fullName: '',
        email: '',
        password: '',
        status: 'ACTIVE',
      });
    }
  }, [open, editingUser]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSubmit(form);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4">
        <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-[#0F172A]">
                {isEditing ? `Cập nhật tài khoản ${editingUser.username}` : 'Thêm người dùng mới'}
              </h3>
              <p className="text-xs text-[#64748B]">Vai trò mặc định: Quản trị viên (ADMIN)</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-100 text-[#64748B]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#475569] mb-1">
              Tên đăng nhập *
            </label>
            <input
              type="text"
              required
              minLength={3}
              maxLength={60}
              disabled={isEditing}
              value={form.username}
              onChange={(e) => setForm({ ...form, username: e.target.value })}
              placeholder="VD: admin02"
              className="w-full border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm bg-white font-mono disabled:bg-[#F1F5F9] disabled:text-[#64748B]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#475569] mb-1">
              Họ và tên *
            </label>
            <input
              type="text"
              required
              maxLength={120}
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              placeholder="VD: Nguyễn Văn Quản Trị"
              className="w-full border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm bg-white"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#475569] mb-1">Email</label>
            <input
              type="email"
              maxLength={120}
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="VD: admin@ctu.edu.vn"
              className="w-full border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm bg-white"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#475569] mb-1">Vai trò</label>
              <input
                type="text"
                readOnly
                value="ADMIN (Quản trị viên)"
                className="w-full border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm bg-[#F8FAFC] text-[#475569] font-medium"
              />
            </div>

            {isEditing && (
              <div>
                <label className="block text-xs font-semibold text-[#475569] mb-1">
                  Trạng thái
                </label>
                <select
                  value={form.status}
                  onChange={(e) =>
                    setForm({ ...form, status: e.target.value as 'ACTIVE' | 'LOCKED' })
                  }
                  className="w-full border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm bg-white"
                >
                  <option value="ACTIVE">Hoạt động</option>
                  <option value="LOCKED">Đã khóa</option>
                </select>
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#475569] mb-1">
              {isEditing ? 'Mật khẩu mới (tùy chọn)' : 'Mật khẩu *'}
            </label>
            <input
              type="password"
              required={!isEditing}
              minLength={isEditing ? undefined : 6}
              maxLength={100}
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              placeholder={
                isEditing ? 'Để trống nếu giữ nguyên mật khẩu' : 'Tối thiểu 6 ký tự...'
              }
              className="w-full border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm bg-white"
            />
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
              disabled={isSubmitting}
              className="px-4 py-2 rounded-lg text-sm font-semibold bg-[#2563EB] text-white hover:bg-blue-700 disabled:opacity-50 flex items-center gap-1.5"
            >
              {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{isEditing ? 'Lưu thay đổi' : 'Tạo người dùng'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
