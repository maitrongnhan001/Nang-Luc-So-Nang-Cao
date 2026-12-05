import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';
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
  wsConnected: boolean;
  activeNodeId: number;
  masterNodeId: number;
}

export function Sidebar({
  navItems,
  activeTab,
  onSelectTab,
  activeSubTab,
  onSelectSubTab,
  wsConnected,
  activeNodeId,
  masterNodeId,
}: SidebarProps) {
  const [expanded, setExpanded] = useState<Record<string, boolean>>({ grades: true });
  return (
    <aside className="w-[244px] shrink-0 bg-[#F8FAFC] border-r border-[#E2E8F0] flex flex-col justify-between select-none">
      <div>
        {/* Logo + 2-line Title */}
        <div className="h-[112px] px-4 pt-8 flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#2563EB] flex items-center justify-center text-white font-bold text-lg shadow-xs shrink-0">
            ĐH
          </div>
          <div className="w-[145px] text-[11px] font-bold leading-[1.2] text-[#0F172A] pt-1">
            Hệ Thống Quản Lý
            <br />
            Học Vụ &amp; Sinh Viên Phân Tán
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

      {/* Live WebSocket Cluster Telemetry Pill in Sidebar Footer */}
      <div className="p-4 border-t border-[#E2E8F0] space-y-2 text-xs">
        <div className="flex items-center justify-between">
          <span className="text-[#64748B] font-medium">Socket Trực tuyến</span>
          <span
            className={`inline-flex items-center gap-1 font-semibold ${
              wsConnected ? 'text-emerald-600' : 'text-amber-600'
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                wsConnected ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'
              }`}
            />
            {wsConnected ? 'Đang kết nối' : 'Đang nối lại'}
          </span>
        </div>
        <div className="flex items-center justify-between text-[#334155]">
          <span>Node phục vụ:</span>
          <span className="font-bold text-[#2563EB]">Node 0{activeNodeId}</span>
        </div>
        <div className="flex items-center justify-between text-[#334155]">
          <span>Master hiện tại:</span>
          <span className="font-bold text-emerald-700">Node 0{masterNodeId}</span>
        </div>
      </div>
    </aside>
  );
}
