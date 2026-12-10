import { Edit3, Loader2, Plus, RefreshCw, Search, ShieldCheck, Trash2 } from 'lucide-react';
import { UserItem } from '../../api/client';
import { formatDateOnly } from '../../utils/formatters';

interface UsersPageProps {
  users: UserItem[];
  isLoadingUsers?: boolean;
  userSearch: string;
  onUserSearchChange: (q: string) => void;
  userStatusFilter: string;
  onUserStatusFilterChange: (status: string) => void;
  onRefresh: () => void;
  onAddUser: () => void;
  onEditUser: (user: UserItem) => void;
  onDeleteUser: (user: UserItem) => void;
}

export function UsersPage({
  users,
  isLoadingUsers = false,
  userSearch,
  onUserSearchChange,
  userStatusFilter,
  onUserStatusFilterChange,
  onRefresh,
  onAddUser,
  onEditUser,
  onDeleteUser,
}: UsersPageProps) {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-[#0F172A]">Quản lý Người dùng</h2>
          <p className="text-sm text-[#64748B]">
            Quản lý tài khoản quản trị hệ thống (hiện chỉ áp dụng vai trò ADMIN).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-2.5" />
            <input
              type="text"
              value={userSearch}
              onChange={(e) => onUserSearchChange(e.target.value)}
              placeholder="Tìm tên đăng nhập, họ tên, email..."
              className="pl-9 pr-3 py-2 border border-[#E2E8F0] rounded-lg text-sm bg-white w-64"
            />
          </div>
          <select
            value={userStatusFilter}
            onChange={(e) => onUserStatusFilterChange(e.target.value)}
            className="border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm bg-white font-medium text-[#0F172A]"
          >
            <option value="">Tất cả trạng thái</option>
            <option value="ACTIVE">Đang hoạt động</option>
            <option value="LOCKED">Đã khóa</option>
          </select>
          <button
            type="button"
            onClick={onRefresh}
            className="p-2.5 rounded-lg bg-slate-100 hover:bg-slate-200 transition-colors"
            title="Làm mới"
          >
            <RefreshCw className={`w-4 h-4 ${isLoadingUsers ? 'animate-spin' : ''}`} />
          </button>
          <button
            type="button"
            onClick={onAddUser}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-sm font-semibold shadow-xs transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Thêm người dùng</span>
          </button>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-[#E2E8F0] overflow-hidden shadow-xs relative">
        {isLoadingUsers && (
          <div className="absolute inset-0 bg-white/60 flex items-center justify-center z-10 pointer-events-none">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white border border-[#E2E8F0] shadow-xs text-xs font-medium text-[#2563EB]">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Đang tải...</span>
            </div>
          </div>
        )}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] text-left border-collapse text-sm">
            <thead>
              <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#475569] font-semibold">
                <th className="py-3.5 px-4">Tên đăng nhập</th>
                <th className="py-3.5 px-4">Họ và tên</th>
                <th className="py-3.5 px-4">Email</th>
                <th className="py-3.5 px-4 text-center">Vai trò</th>
                <th className="py-3.5 px-4 text-center">Trạng thái</th>
                <th className="py-3.5 px-4">Ngày tạo</th>
                <th className="py-3.5 px-4 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {users.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-[#64748B]">
                    Chưa có tài khoản người dùng phù hợp.
                  </td>
                </tr>
              ) : (
                users.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50 transition-colors">
                    <td className="py-3.5 px-4 font-mono font-semibold text-[#2563EB]">
                      {u.username}
                    </td>
                    <td className="py-3.5 px-4 font-medium text-[#0F172A]">{u.fullName}</td>
                    <td className="py-3.5 px-4 text-[#475569]">{u.email || '—'}</td>
                    <td className="py-3.5 px-4 text-center">
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        {u.role || 'ADMIN'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <span
                        className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                          u.status === 'ACTIVE'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-rose-50 text-rose-700'
                        }`}
                      >
                        {u.status === 'ACTIVE' ? 'Hoạt động' : 'Đã khóa'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#64748B]">
                      {u.createdAt ? formatDateOnly(u.createdAt.slice(0, 10)) : '—'}
                    </td>
                    <td className="py-3.5 px-4 text-right space-x-2">
                      <button
                        type="button"
                        onClick={() => onEditUser(u)}
                        className="p-1.5 rounded-lg hover:bg-blue-50 text-[#2563EB]"
                        title="Chỉnh sửa"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteUser(u)}
                        className="p-1.5 rounded-lg hover:bg-red-50 text-red-600"
                        title="Xoá"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
