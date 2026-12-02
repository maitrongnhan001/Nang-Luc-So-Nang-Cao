import { Activity, Bot, LogOut, UserCheck } from 'lucide-react';
import { AuthUser } from '../../api/client';

interface TopbarProps {
  currentTabLabel: string;
  wsOnlineUsers: number;
  wsDailyHits: number;
  isAgentOpen: boolean;
  onToggleAgent: () => void;
  authUser: AuthUser;
  onLogout: () => void;
}

export function Topbar({
  currentTabLabel,
  wsOnlineUsers,
  wsDailyHits,
  isAgentOpen,
  onToggleAgent,
  authUser,
  onLogout,
}: TopbarProps) {
  return (
    <header className="h-16 bg-white border-b border-[#E2E8F0] px-8 flex items-center justify-between shrink-0">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-sm">
        <span className="text-[#64748B]">Trang chủ</span>
        <span className="text-[#94A3B8]">&gt;</span>
        <span className="font-semibold text-[#0F172A]">{currentTabLabel}</span>
      </div>

      <div className="flex items-center gap-5">
        {/* Live Socket Telemetry Summary */}
        <div className="hidden md:flex items-center gap-3 text-xs bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg px-3 py-1.5 text-[#475569]">
          <span className="flex items-center gap-1.5">
            <UserCheck className="w-3.5 h-3.5 text-emerald-600" />
            <strong>{wsOnlineUsers}</strong> trực tuyến
          </span>
          <span className="text-[#CBD5E1]">|</span>
          <span className="flex items-center gap-1.5">
            <Activity className="w-3.5 h-3.5 text-[#2563EB]" />
            <strong>{wsDailyHits.toLocaleString('vi-VN')}</strong> lượt hôm nay
          </span>
        </div>

        {/* AI Agent Side Panel Toggle */}
        <button
          type="button"
          onClick={onToggleAgent}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 border transition-colors ${
            isAgentOpen
              ? 'bg-[#2563EB] text-white border-[#2563EB]'
              : 'bg-[#F8FAFC] text-[#0F172A] border-[#E2E8F0] hover:bg-slate-100'
          }`}
          title="Mở / Đóng Trợ lý AI"
        >
          <Bot className="w-3.5 h-3.5" />
          <span>AI Agent</span>
        </button>

        {/* Admin Profile + Logout */}
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-[#2563EB] text-white font-bold text-xs flex items-center justify-center">
            {authUser?.username ? authUser.username.slice(0, 2).toUpperCase() : 'AD'}
          </div>
          <div className="leading-tight">
            <div className="text-sm font-bold text-[#0F172A]">
              {authUser?.fullName || 'Quản trị viên Hệ thống'}
            </div>
            <div className="text-[11px] text-[#64748B]">{authUser?.role || 'ADMIN'}</div>
          </div>
          <button
            type="button"
            onClick={onLogout}
            title="Đăng xuất"
            className="ml-2 p-2 rounded-lg text-[#64748B] hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  );
}
