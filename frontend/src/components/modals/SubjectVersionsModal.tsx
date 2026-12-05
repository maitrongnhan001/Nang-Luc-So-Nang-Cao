import React from 'react';
import { X, History, CheckCircle2, Archive } from 'lucide-react';
import { SubjectVersionHistoryResponse } from '../../api/client';

interface SubjectVersionsModalProps {
  open: boolean;
  history: SubjectVersionHistoryResponse | null;
  loading: boolean;
  onClose: () => void;
}

export function SubjectVersionsModal({
  open,
  history,
  loading,
  onClose,
}: SubjectVersionsModalProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 bg-[#0F172A]/40 backdrop-blur-[2px] flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-xl max-w-2xl w-full overflow-hidden max-h-[85vh] flex flex-col">
        <div className="px-6 py-4 border-b border-[#E2E8F0] flex items-center justify-between bg-[#F8FAFC]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center">
              <History className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#0F172A]">
                Lịch sử Phiên bản Môn học {history?.subjectCode || ''}
              </h3>
              <p className="text-xs text-[#64748B]">
                Mỗi lần chỉnh sửa tạo một phiên bản mới và mã học phần riêng biệt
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

        <div className="p-6 overflow-y-auto space-y-3">
          {loading ? (
            <div className="py-10 text-center text-sm text-[#64748B]">
              Đang tải lịch sử phiên bản...
            </div>
          ) : !history || history.versions.length === 0 ? (
            <div className="py-10 text-center text-sm text-[#64748B]">
              Không có dữ liệu phiên bản.
            </div>
          ) : (
            history.versions.map((v) => (
              <div
                key={v.versionId}
                className={`p-4 rounded-xl border transition-colors ${
                  v.active
                    ? 'bg-[#EFF6FF]/50 border-[#BFDBFE]'
                    : 'bg-[#F8FAFC] border-[#E2E8F0]'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                        v.active
                          ? 'bg-[#2563EB] text-white'
                          : 'bg-[#E2E8F0] text-[#475569]'
                      }`}
                    >
                      {v.active ? (
                        <CheckCircle2 className="w-3 h-3" />
                      ) : (
                        <Archive className="w-3 h-3" />
                      )}
                      v{v.version} {v.active ? '(Hiện hành)' : '(Lưu trữ)'}
                    </span>
                    <span className="font-mono text-xs font-semibold text-[#0F172A] bg-white px-2 py-0.5 rounded border border-[#E2E8F0]">
                      Mã HP: {v.courseCode}
                    </span>
                  </div>
                  <span className="text-xs text-[#64748B]">
                    {v.createdAt ? new Date(v.createdAt).toLocaleString('vi-VN') : ''}
                  </span>
                </div>

                <div className="mt-2.5 grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                  <div className="sm:col-span-2">
                    <span className="text-[#64748B]">Tên môn học: </span>
                    <span className="font-semibold text-[#0F172A]">{v.subjectName}</span>
                  </div>
                  <div>
                    <span className="text-[#64748B]">Tín chỉ: </span>
                    <span className="font-semibold text-[#0F172A]">{v.credits}</span>
                  </div>
                  <div className="sm:col-span-2">
                    <span className="text-[#64748B]">Khoa: </span>
                    <span className="font-medium text-[#334155]">{v.deptName}</span>
                  </div>
                  <div>
                    <span className="text-[#64748B]">Tỉ lệ: </span>
                    <span className="font-medium text-[#334155]">
                      {v.midtermWeight}% / {v.finalWeight}%
                    </span>
                  </div>
                </div>

                {v.description && (
                  <p className="mt-2 text-xs text-[#475569] italic border-t border-[#E2E8F0]/70 pt-2">
                    {v.description}
                  </p>
                )}
              </div>
            ))
          )}
        </div>

        <div className="px-6 py-3.5 border-t border-[#E2E8F0] bg-[#F8FAFC] flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-[#334155] bg-white border border-[#CBD5E1] rounded-lg hover:bg-[#F1F5F9] transition-colors"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
}
