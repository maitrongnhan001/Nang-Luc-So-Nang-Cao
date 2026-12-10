import React, { useState } from 'react';
import { ChevronDown, LogOut } from 'lucide-react';
import { AuthUser } from '../../api/client';
import { TabKey } from '../../types/navigation';

export interface NavSubItem {
  key: string;
  label: string;
}

export interface NavItem {
  key: TabKey;
  label: string;
  icon: React.ReactNode;
  subItems?: NavSubItem[];
}

interface SidebarProps {
  navItems: NavItem[];
  activeTab: TabKey;
  onSelectTab: (tab: TabKey) => void;
  activeSubTab?: string;
  onSelectSubTab?: (tab: TabKey, subKey: string) => void;
  authUser: AuthUser;
  onLogout: () => void;
}

export function Sidebar({
  navItems,
  activeTab,
  onSelectTab,
  activeSubTab,
  onSelectSubTab,
  authUser,
  onLogout,
}: SidebarProps) {
  const [expanded, setExpanded] = useState<Record<string, boolean>>({ grades: true });
  return (
    <aside className="w-[244px] h-screen sticky top-0 shrink-0 bg-[#F8FAFC] border-r border-[#E2E8F0] flex flex-col justify-between select-none">
      <div className="min-h-0 flex-1 overflow-y-auto">
        {/* Logo + 2-line Title */}
        <div className="h-[112px] px-4 pt-8 flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#2563EB] flex items-center justify-center text-white font-bold text-lg shadow-xs shrink-0">
            ĐH
          </div>
          <div className="w-[145px] text-[11px] font-bold leading-[1.2] text-[#0F172A] pt-1">
            Hệ Thống Quản Lý
            <br />
            Học Vụ &amp; Sinh Viên
          </div>
        </div>

        {/* Navigation Menu */}
        <nav className="mt-4 space-y-1.5 pr-4">
          {navItems.map((item) => {
            const isActive = activeTab === item.key;
            const hasSubItems = Boolean(item.subItems && item.subItems.length > 0);
            const isExpanded = Boolean(expanded[item.key]);
            return (
              <div key={item.key}>
                <button
                  onClick={() => {
                    onSelectTab(item.key);
                    if (hasSubItems) {
                      setExpanded((prev) => ({
                        ...prev,
                        [item.key]: isActive ? !prev[item.key] : true,
                      }));
                    }
                  }}
                  className={`w-[228px] h-[48px] flex items-center justify-between gap-2 px-4 rounded-r-lg text-[14px] transition-all relative ${
                    isActive
                      ? 'bg-[#EEF2F6] text-[#2563EB] font-bold before:content-[""] before:absolute before:left-0 before:top-0 before:bottom-0 before:w-1 before:bg-[#2563EB]'
                      : 'text-[#334155] font-normal hover:bg-slate-100'
                  }`}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <span className={isActive ? 'text-[#2563EB]' : 'text-[#64748B]'}>{item.icon}</span>
                    <span className="truncate">{item.label}</span>
                  </span>
                  {hasSubItems && (
                    <ChevronDown
                      className={`w-4 h-4 shrink-0 transition-transform ${
                        isExpanded ? 'rotate-180' : ''
                      } ${isActive ? 'text-[#2563EB]' : 'text-[#64748B]'}`}
                    />
                  )}
                </button>

                {hasSubItems && isExpanded && (
                  <div className="ml-7 pl-3 mt-1 space-y-1 border-l border-[#E2E8F0]">
                    {item.subItems!.map((sub) => {
                      const isSubActive = isActive && activeSubTab === sub.key;
                      return (
                        <button
                          key={sub.key}
                          onClick={() => onSelectSubTab?.(item.key, sub.key)}
                          className={`w-full text-left px-3 py-2 rounded-lg text-[13px] transition-colors truncate ${
                            isSubActive
                              ? 'bg-[#2563EB]/10 text-[#2563EB] font-semibold'
                              : 'text-[#475569] hover:bg-slate-100 hover:text-[#0F172A]'
                          }`}
                        >
                          {sub.label}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>
      </div>

      <div>
        {/* Admin Profile + Logout */}
        <div className="p-3.5 border-t border-[#E2E8F0] flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-full bg-[#2563EB] text-white font-bold text-xs flex items-center justify-center shrink-0">
            {authUser?.username ? authUser.username.slice(0, 2).toUpperCase() : 'AD'}
          </div>
          <div className="leading-tight min-w-0 flex-1">
            <div className="text-sm font-bold text-[#0F172A] truncate" title={authUser?.fullName || 'Quản trị viên Hệ thống'}>
              {authUser?.fullName || 'Quản trị viên Hệ thống'}
            </div>
            <div className="text-[11px] text-[#64748B] truncate">{authUser?.role || 'ADMIN'}</div>
          </div>
          <button
            type="button"
            onClick={onLogout}
            title="Đăng xuất"
            className="p-2 rounded-lg text-[#64748B] hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer shrink-0"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </aside>
  );
}
