import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Bot,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  FileSpreadsheet,
  FileText,
  Loader2,
  RotateCcw,
  Send,
  ShieldAlert,
  Trash2,
  Wrench,
  X,
  XCircle,
} from 'lucide-react';
import { AgentChatEntry, StoredActionCard, isPopupAction } from '../hooks/useAgentChat';
import { AgentStatus, ExportDatasetItem, ToolTraceItem } from '../api/agentApi';
import {
  AgentMessageBlock,
  TableAlignment,
  parseAgentMessageBlocks,
} from '../utils/agentMessageMarkdown';
import {
  ExcelSheetData,
  downloadExcelWorkbook,
  stripMarkdownFormatting,
} from '../utils/excelExport';

export const AGENT_PANEL_WIDTH_STORAGE_KEY = 'ctu_agent_panel_width';
export const DEFAULT_AGENT_PANEL_WIDTH = 420;
export const MIN_AGENT_PANEL_WIDTH = 340;
export const MAX_AGENT_PANEL_WIDTH = 900;

export function getMaxAgentPanelWidth(viewportWidth: number): number {
  if (viewportWidth < 1024) {
    return Math.min(MAX_AGENT_PANEL_WIDTH, Math.max(MIN_AGENT_PANEL_WIDTH, viewportWidth - 24));
  }
  return Math.min(MAX_AGENT_PANEL_WIDTH, Math.max(MIN_AGENT_PANEL_WIDTH, viewportWidth - 244 - 380));
}

export function clampAgentPanelWidth(width: number, viewportWidth: number): number {
  if (viewportWidth < MIN_AGENT_PANEL_WIDTH) {
    return viewportWidth;
  }
  const safeWidth = Number.isFinite(width) ? width : DEFAULT_AGENT_PANEL_WIDTH;
  const maxWidth = getMaxAgentPanelWidth(viewportWidth);
  return Math.min(maxWidth, Math.max(MIN_AGENT_PANEL_WIDTH, Math.round(safeWidth)));
}

interface AgentSidePanelProps {
  isOpen: boolean;
  onClose: () => void;
  activeTab: string;
  activeTabLabel: string;
  onNavigateTab: (tab: string) => void;
  messages: AgentChatEntry[];
  status: AgentStatus | null;
  isSending: boolean;
  onSendMessage: (text: string) => void;
  onConfirmAction: (messageId: string, card: StoredActionCard) => void;
  onCancelAction: (messageId: string, actionId: string) => void;
  onOpenInsertForm: (messageId: string, card: StoredActionCard) => void;
  onClearHistory: () => void;
  width?: number;
  onWidthChange?: (width: number) => void;
}

const TAB_LABELS: Record<string, string> = {
  students: 'Quản lý Sinh viên',
  grades: 'Học phần & Điểm số',
  contracts: 'Hợp đồng Học phí',
  analytics: 'Thống kê & Xếp hạng',
  users: 'Quản lý Người dùng',
};

const STARTER_PROMPTS = [
  'Có bao nhiêu sinh viên đang theo học và ai đứng đầu BXH GPA?',
  'Liệt kê danh sách các khoa và trạng thái cụm 4 node hiện tại.',
  'Tính học phí dự kiến học kỳ 2024 - 2025 HK1 cho sinh viên SV20210001.',
  'Thêm sinh viên Trần Minh Khôi, nam, sinh ngày 2004-06-15, khoa Công nghệ Thông tin.',
  'Kiểm tra bảng điểm học phần CS403.',
];

function sanitizeProsePipes(text: string): string {
  return text.replace(/\s+\|\s+/g, ' · ');
}

function renderInlineFormatting(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*\n]+\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-[#0F172A]">
          {sanitizeProsePipes(part.slice(2, -2))}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={idx}
          className="px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 font-mono text-[11px] text-[#2563EB]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return (
        <em key={idx} className="italic text-[#334155]">
          {sanitizeProsePipes(part.slice(1, -1))}
        </em>
      );
    }
    return <React.Fragment key={idx}>{sanitizeProsePipes(part)}</React.Fragment>;
  });
}

function alignmentClass(align: TableAlignment | undefined): string {
  if (align === 'center') return 'text-center';
  if (align === 'right') return 'text-right';
  return 'text-left';
}

interface ExtractedMarkdownTable {
  title: string;
  headers: string[];
  rows: string[][];
}

function extractMarkdownTables(blocks: AgentMessageBlock[] | undefined): ExtractedMarkdownTable[] {
  if (!blocks) return [];
  const tables: ExtractedMarkdownTable[] = [];
  let lastHeading = '';
  for (const block of blocks) {
    if (block.type === 'heading') {
      lastHeading = stripMarkdownFormatting(block.text);
    } else if (block.type === 'table') {
      tables.push({
        title: lastHeading || `Bảng ${tables.length + 1}`,
        headers: block.headers,
        rows: block.rows,
      });
    }
  }
  return tables;
}

function MarkdownTableCard({
  headers,
  alignments,
  rows,
  sheetTitle,
}: {
  headers: string[];
  alignments: TableAlignment[];
  rows: string[][];
  sheetTitle: string;
}) {
  const [exported, setExported] = useState(false);

  useEffect(() => {
    if (!exported) return;
    const timer = window.setTimeout(() => setExported(false), 1800);
    return () => window.clearTimeout(timer);
  }, [exported]);

  const handleExportTable = () => {
    const cleanTitle = sheetTitle || 'Dữ liệu bảng';
    const sheet: ExcelSheetData = {
      sheetName: cleanTitle,
      headers: headers.map((h) => stripMarkdownFormatting(h)),
      rows: rows.map((row) => row.map((cell) => stripMarkdownFormatting(cell))),
    };
    downloadExcelWorkbook([sheet], cleanTitle);
    setExported(true);
  };

  return (
    <div className="my-2 w-full max-w-full rounded-xl border border-[#E2E8F0] bg-white shadow-sm overflow-hidden">
      <div className="px-2.5 py-1.5 bg-[#F8FAFC] border-b border-[#E2E8F0] flex items-center justify-between gap-2">
        <span className="text-[11px] font-medium text-[#64748B] tabular-nums">
          {rows.length} dòng
        </span>
        <button
          type="button"
          onClick={handleExportTable}
          title="Xuất bảng này ra tệp Excel (.xlsx)"
          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-semibold transition-colors ${
            exported
              ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
              : 'bg-white border-[#CBD5E1] text-[#334155] hover:border-emerald-500 hover:text-emerald-700 hover:bg-emerald-50/60'
          }`}
        >
          {exported ? (
            <>
              <Check className="w-3 h-3 text-emerald-600" />
              <span>Đã tải</span>
            </>
          ) : (
            <>
              <FileSpreadsheet className="w-3 h-3 text-emerald-600" />
              <span>Xuất Excel</span>
            </>
          )}
        </button>
      </div>
      <div className="w-full max-w-full overflow-x-auto">
        <table className="w-full border-collapse text-[12px]">
          <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0]">
            <tr>
              {headers.map((header, colIdx) => (
                <th
                  key={colIdx}
                  className={`px-2.5 py-2 font-semibold text-[#475569] text-[11px] whitespace-nowrap ${alignmentClass(
                    alignments[colIdx]
                  )}`}
                >
                  {renderInlineFormatting(header)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E8F0]">
            {rows.map((row, rowIdx) => (
              <tr
                key={rowIdx}
                className="odd:bg-white even:bg-[#F8FAFC]/60 hover:bg-blue-50/40 transition-colors"
              >
                {row.map((cell, colIdx) => (
                  <td
                    key={colIdx}
                    className={`px-2.5 py-2 align-top leading-snug tabular-nums ${
                      colIdx === 0 ? 'font-medium text-[#0F172A]' : 'text-[#1E293B]'
                    } ${alignmentClass(alignments[colIdx])}`}
                  >
                    {renderInlineFormatting(cell)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function ExportDatasetsBar({
  exportDatasets,
  markdownTables,
  containsTable,
}: {
  exportDatasets?: ExportDatasetItem[];
  markdownTables: ExtractedMarkdownTable[];
  containsTable: boolean;
}) {
  const [exported, setExported] = useState(false);

  useEffect(() => {
    if (!exported) return;
    const timer = window.setTimeout(() => setExported(false), 1800);
    return () => window.clearTimeout(timer);
  }, [exported]);

  const hasBackendDatasets = Boolean(exportDatasets && exportDatasets.length > 0);
  if (!hasBackendDatasets && markdownTables.length <= 1) {
    return null;
  }

  let summaryLabel = '';
  let buttonLabel = '';

  const handleExport = () => {
    if (exportDatasets && exportDatasets.length > 0) {
      const sheets: ExcelSheetData[] = exportDatasets.map((ds) => ({
        sheetName: ds.sheetName || ds.title || ds.toolName,
        headers: ds.columns,
        rows: ds.rows,
      }));
      const baseName =
        exportDatasets.length === 1 ? exportDatasets[0].title || exportDatasets[0].toolName : 'ctu-agent-data';
      downloadExcelWorkbook(sheets, baseName);
      setExported(true);
      return;
    }

    if (markdownTables.length > 1) {
      const sheets: ExcelSheetData[] = markdownTables.map((t) => ({
        sheetName: t.title,
        headers: t.headers.map((h) => stripMarkdownFormatting(h)),
        rows: t.rows.map((r) => r.map((c) => stripMarkdownFormatting(c))),
      }));
      downloadExcelWorkbook(sheets, markdownTables[0].title || 'ctu-agent-tables');
      setExported(true);
    }
  };

  if (exportDatasets && exportDatasets.length > 0) {
    const totalRows = exportDatasets.reduce((sum, ds) => sum + ds.rows.length, 0);
    summaryLabel =
      exportDatasets.length === 1
        ? `${exportDatasets[0].title} · ${totalRows} dòng`
        : `${exportDatasets.length} bảng dữ liệu · ${totalRows} dòng`;
    buttonLabel = containsTable ? 'Xuất dữ liệu gốc (.xlsx)' : 'Xuất Excel (.xlsx)';
  } else {
    const totalRows = markdownTables.reduce((sum, t) => sum + t.rows.length, 0);
    summaryLabel = `${markdownTables.length} bảng · ${totalRows} dòng`;
    buttonLabel = 'Xuất tất cả bảng (.xlsx)';
  }

  return (
    <div className="mt-2 px-2.5 py-2 rounded-lg border border-emerald-200 bg-emerald-50/70 flex items-center justify-between gap-2">
      <span className="text-[11px] text-emerald-900 font-medium truncate">{summaryLabel}</span>
      <button
        type="button"
        onClick={handleExport}
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold shrink-0 transition-colors"
      >
        {exported ? (
          <>
            <Check className="w-3.5 h-3.5" />
            <span>Đã tải .xlsx</span>
          </>
        ) : (
          <>
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>{buttonLabel}</span>
          </>
        )}
      </button>
    </div>
  );
}

function SafeMessageBody({
  content,
  isUser,
  precomputedBlocks,
}: {
  content: string;
  isUser: boolean;
  precomputedBlocks?: AgentMessageBlock[];
}) {
  if (isUser) {
    return <p className="whitespace-pre-wrap text-[13px] leading-relaxed">{content}</p>;
  }

  const blocks = precomputedBlocks ?? parseAgentMessageBlocks(content);
  let lastHeading = '';
  let tableCounter = 0;

  return (
    <div className="min-w-0">
      {blocks.map((block, idx) => {
        switch (block.type) {
          case 'heading':
            lastHeading = stripMarkdownFormatting(block.text);
            return (
              <h4
                key={`h-${idx}`}
                className="text-[13px] font-bold text-[#0F172A] mt-2.5 mb-1 first:mt-0"
              >
                {renderInlineFormatting(block.text)}
              </h4>
            );
          case 'paragraph':
            return (
              <p key={`p-${idx}`} className="text-[13px] leading-relaxed text-[#1E293B] my-1">
                {renderInlineFormatting(block.text)}
              </p>
            );
          case 'ul':
            return (
              <ul
                key={`ul-${idx}`}
                className="list-disc pl-4 space-y-1 my-1.5 text-[13px] text-[#334155]"
              >
                {block.items.map((item, itemIdx) => (
                  <li key={itemIdx}>{renderInlineFormatting(item)}</li>
                ))}
              </ul>
            );
          case 'ol':
            return (
              <ol
                key={`ol-${idx}`}
                className="list-decimal pl-5 space-y-1 my-1.5 text-[13px] text-[#334155]"
              >
                {block.items.map((item, itemIdx) => (
                  <li key={itemIdx}>{renderInlineFormatting(item)}</li>
                ))}
              </ol>
            );
          case 'hr':
            return <hr key={`hr-${idx}`} className="my-2 border-[#E2E8F0]" />;
          case 'table': {
            tableCounter += 1;
            const sheetTitle = lastHeading || `Bảng ${tableCounter}`;
            return (
              <MarkdownTableCard
                key={`tbl-${idx}`}
                headers={block.headers}
                alignments={block.alignments}
                rows={block.rows}
                sheetTitle={sheetTitle}
              />
            );
          }
        }
      })}
    </div>
  );
}

function ToolTraceDisclosure({ traces }: { traces: ToolTraceItem[] }) {
  const [expanded, setExpanded] = useState(false);
  if (!traces || traces.length === 0) return null;

  return (
    <div className="mt-2 border border-[#E2E8F0] rounded-lg bg-[#F8FAFC]">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="w-full px-2.5 py-1.5 flex items-center justify-between text-[11px] text-[#475569] hover:text-[#0F172A]"
      >
        <span className="inline-flex items-center gap-1.5 font-medium">
          <Wrench className="w-3 h-3 text-[#2563EB]" />
          <span>Đã gọi {traces.length} công cụ</span>
        </span>
        {expanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
      </button>
      {expanded && (
        <div className="px-2.5 pb-2 space-y-1 border-t border-[#E2E8F0] pt-1.5">
          {traces.map((t, idx) => (
            <div key={idx} className="flex items-start justify-between gap-2 text-[11px]">
              <span className="inline-flex items-center gap-1.5 font-mono text-[#0F172A] shrink-0">
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    t.success ? 'bg-emerald-500' : 'bg-red-500'
                  }`}
                />
                {t.toolName}
              </span>
              <span className="text-[#64748B] text-right truncate">{t.summary}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function PopupActionStatusBanner({
  card,
  activeTab,
  onOpenPopup,
  onNavigateTab,
}: {
  card: StoredActionCard;
  activeTab: string;
  onOpenPopup: () => void;
  onNavigateTab: (tab: string) => void;
}) {
  const { action, state, resultSummary, errorMessage } = card;
  const isDelete = action.operation === 'DELETE';
  const targetTab = action.affectedTabs?.find((t) => t !== activeTab) || action.affectedTabs?.[0];

  if (state === 'EXECUTED') {
    return (
      <div className="mt-2.5 p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs space-y-1.5">
        <div className="flex items-center gap-1.5 font-semibold">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>
            {resultSummary || (isDelete ? 'Đã xoá dữ liệu thành công!' : 'Đã lưu dữ liệu thành công!')}
          </span>
        </div>
        {targetTab && targetTab !== activeTab && (
          <button
            type="button"
            onClick={() => onNavigateTab(targetTab)}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2563EB] hover:underline"
          >
            <span>Mở trang {TAB_LABELS[targetTab] || targetTab}</span>
            <ArrowUpRight className="w-3 h-3" />
          </button>
        )}
      </div>
    );
  }

  if (state === 'CANCELLED') {
    return (
      <div className="mt-2.5 p-2.5 rounded-xl bg-slate-100 border border-slate-200 text-[#475569] text-xs flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 font-medium">
          <XCircle className="w-4 h-4 text-[#64748B] shrink-0" />
          <span>
            {isDelete
              ? 'Đã huỷ thao tác xoá — dữ liệu được giữ nguyên.'
              : 'Đã đóng biểu mẫu — chưa lưu dữ liệu.'}
          </span>
        </span>
        <button
          type="button"
          onClick={onOpenPopup}
          className="px-2.5 py-1 rounded-lg bg-white border border-slate-300 hover:border-[#2563EB] text-[#2563EB] font-semibold text-[11px] shrink-0 transition-colors"
        >
          {isDelete ? 'Mở lại hộp thoại' : 'Mở lại biểu mẫu'}
        </button>
      </div>
    );
  }

  if (state === 'FAILED') {
    return (
      <div className="mt-2.5 p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 font-medium">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{errorMessage || 'Thực thi thao tác thất bại.'}</span>
        </span>
        <button
          type="button"
          onClick={onOpenPopup}
          className="px-2.5 py-1 rounded-lg bg-white border border-red-300 hover:bg-red-100 text-red-700 font-semibold text-[11px] shrink-0 transition-colors"
        >
          Mở hộp thoại
        </button>
      </div>
    );
  }

  return (
    <div
      className={`mt-2.5 p-3 rounded-xl border text-xs space-y-1.5 ${
        isDelete ? 'bg-red-50/70 border-red-200' : 'bg-blue-50/70 border-blue-200'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          {isDelete ? (
            <Trash2 className="w-4 h-4 text-red-600 shrink-0" />
          ) : (
            <FileText className="w-4 h-4 text-[#2563EB] shrink-0" />
          )}
          <span className="font-semibold text-[#0F172A] truncate">
            {isDelete ? `Đã mở xác nhận: ${action.title}` : `Đã mở biểu mẫu: ${action.title}`}
          </span>
        </div>
        <button
          type="button"
          onClick={onOpenPopup}
          className={`px-2.5 py-1 rounded-lg text-white font-semibold text-[11px] shrink-0 transition-colors ${
            isDelete ? 'bg-red-600 hover:bg-red-700' : 'bg-[#2563EB] hover:bg-blue-700'
          }`}
        >
          {isDelete ? 'Mở hộp thoại' : 'Mở biểu mẫu'}
        </button>
      </div>
    </div>
  );
}

function ActionConfirmationCard({
  card,
  activeTab,
  onConfirm,
  onCancel,
  onNavigateTab,
}: {
  card: StoredActionCard;
  activeTab: string;
  onConfirm: () => void;
  onCancel: () => void;
  onNavigateTab: (tab: string) => void;
}) {
  const { action, state, resultSummary, errorMessage } = card;
  const opBadgeClass =
    action.operation === 'CREATE'
      ? 'bg-blue-50 text-[#2563EB] border-blue-200'
      : action.operation === 'UPDATE'
      ? 'bg-amber-50 text-amber-700 border-amber-200'
      : 'bg-red-50 text-red-700 border-red-200';

  const targetTab = action.affectedTabs?.find((t) => t !== activeTab) || action.affectedTabs?.[0];

  return (
    <div className="mt-2.5 rounded-xl border border-[#CBD5E1] bg-white shadow-xs overflow-hidden">
      <div className="px-3.5 py-2.5 bg-[#F8FAFC] border-b border-[#E2E8F0] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className={`px-2 py-0.5 rounded text-[10px] font-bold border shrink-0 ${opBadgeClass}`}>
            {action.operation}
          </span>
          <span className="font-bold text-xs text-[#0F172A] truncate">{action.title}</span>
        </div>
        {action.riskLevel === 'HIGH' && (
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-red-100 text-red-700 text-[10px] font-bold shrink-0">
            <ShieldAlert className="w-3 h-3" />
            RỦI RO CAO
          </span>
        )}
      </div>

      <div className="p-3.5 space-y-2.5 text-xs">
        <p className="text-[#475569] leading-relaxed">{action.description}</p>

        {action.previewFields && action.previewFields.length > 0 && (
          <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] divide-y divide-[#E2E8F0]">
            {action.previewFields.map((field, idx) => (
              <div key={idx} className="px-3 py-1.5 flex items-start justify-between gap-3">
                <span className="text-[#64748B] shrink-0">{field.label}</span>
                <span className="font-semibold text-[#0F172A] text-right break-words">{field.value}</span>
              </div>
            ))}
          </div>
        )}

        {action.warningMessage && (
          <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-red-700 flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{action.warningMessage}</span>
          </div>
        )}

        {state === 'PENDING' && (
          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onCancel}
              className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-[#334155] font-semibold transition-colors"
            >
              Huỷ
            </button>
            <button
              type="button"
              onClick={onConfirm}
              className="px-3.5 py-1.5 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white font-semibold transition-colors inline-flex items-center gap-1.5"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Xác nhận</span>
            </button>
          </div>
        )}

        {state === 'EXECUTING' && (
          <div className="flex items-center gap-2 text-[#2563EB] font-semibold pt-1">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Đang thực thi giao dịch...</span>
          </div>
        )}

        {state === 'EXECUTED' && (
          <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 space-y-1.5">
            <div className="flex items-center gap-1.5 font-semibold">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{resultSummary || 'Đã thực thi thành công!'}</span>
            </div>
            {targetTab && targetTab !== activeTab && (
              <button
                type="button"
                onClick={() => onNavigateTab(targetTab)}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2563EB] hover:underline"
              >
                <span>Mở trang {TAB_LABELS[targetTab] || targetTab}</span>
                <ArrowUpRight className="w-3 h-3" />
              </button>
            )}
          </div>
        )}

        {state === 'CANCELLED' && (
          <div className="p-2 rounded-lg bg-slate-100 text-[#64748B] flex items-center gap-1.5 font-medium">
            <XCircle className="w-4 h-4 shrink-0" />
            <span>Đã huỷ — không có dữ liệu nào bị thay đổi.</span>
          </div>
        )}

        {state === 'FAILED' && (
          <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-red-700 space-y-2">
            <div className="flex items-start gap-1.5">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMessage || 'Thực thi thất bại.'}</span>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={onCancel}
                className="px-2.5 py-1 rounded bg-white border border-red-200 text-red-700 hover:bg-red-100 font-medium"
              >
                Đóng
              </button>
              <button
                type="button"
                onClick={onConfirm}
                className="px-2.5 py-1 rounded bg-red-600 text-white hover:bg-red-700 font-semibold inline-flex items-center gap-1"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Thử lại</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export function AgentSidePanel({
  isOpen,
  onClose,
  activeTab,
  activeTabLabel,
  onNavigateTab,
  messages,
  status,
  isSending,
  onSendMessage,
  onConfirmAction,
  onCancelAction,
  onOpenInsertForm,
  onClearHistory,
  width,
  onWidthChange,
}: AgentSidePanelProps) {
  const [draft, setDraft] = useState('');
  const [viewportWidth, setViewportWidth] = useState<number>(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1440
  );
  const [internalWidth, setInternalWidth] = useState<number>(() => {
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1440;
    if (typeof window !== 'undefined') {
      const stored = Number(localStorage.getItem(AGENT_PANEL_WIDTH_STORAGE_KEY));
      if (Number.isFinite(stored) && stored > 0) {
        return clampAgentPanelWidth(stored, vw);
      }
    }
    return clampAgentPanelWidth(DEFAULT_AGENT_PANEL_WIDTH, vw);
  });
  const [isResizing, setIsResizing] = useState(false);
  const dragRef = useRef<{ startX: number; startWidth: number } | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const effectiveWidth = clampAgentPanelWidth(width ?? internalWidth, viewportWidth);
  const maxAllowedWidth = getMaxAgentPanelWidth(viewportWidth);

  const applyWidth = useCallback(
    (nextWidth: number) => {
      const vw = typeof window !== 'undefined' ? window.innerWidth : viewportWidth;
      const clamped = clampAgentPanelWidth(nextWidth, vw);
      if (width === undefined) {
        setInternalWidth(clamped);
      }
      onWidthChange?.(clamped);
    },
    [width, onWidthChange, viewportWidth]
  );

  useEffect(() => {
    try {
      localStorage.setItem(AGENT_PANEL_WIDTH_STORAGE_KEY, String(effectiveWidth));
    } catch {
      // ignore storage quota / privacy errors
    }
  }, [effectiveWidth]);

  useEffect(() => {
    const handleWindowResize = () => {
      const vw = window.innerWidth;
      setViewportWidth(vw);
      if (width !== undefined) {
        const clamped = clampAgentPanelWidth(width, vw);
        if (clamped !== width) {
          onWidthChange?.(clamped);
        }
      } else {
        setInternalWidth((prev) => clampAgentPanelWidth(prev, vw));
      }
    };
    window.addEventListener('resize', handleWindowResize);
    return () => window.removeEventListener('resize', handleWindowResize);
  }, [width, onWidthChange]);

  useEffect(() => {
    if (!isOpen && isResizing) {
      dragRef.current = null;
      setIsResizing(false);
    }
  }, [isOpen, isResizing]);

  useEffect(() => {
    if (!isResizing) return;

    const prevCursor = document.body.style.cursor;
    const prevUserSelect = document.body.style.userSelect;
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';

    const handlePointerMove = (e: PointerEvent) => {
      if (!dragRef.current) return;
      const delta = dragRef.current.startX - e.clientX;
      applyWidth(dragRef.current.startWidth + delta);
    };

    const handlePointerUp = () => {
      dragRef.current = null;
      setIsResizing(false);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);

    return () => {
      document.body.style.cursor = prevCursor;
      document.body.style.userSelect = prevUserSelect;
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, [isResizing, applyWidth]);

  useEffect(() => {
    if (isOpen && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [isOpen, messages, isSending]);

  if (!isOpen) return null;

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!draft.trim() || isSending) return;
    const text = draft;
    setDraft('');
    onSendMessage(text);
  };

  const handleResizePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.preventDefault();
    dragRef.current = { startX: e.clientX, startWidth: effectiveWidth };
    setIsResizing(true);
  };

  const handleResizeDoubleClick = () => {
    applyWidth(DEFAULT_AGENT_PANEL_WIDTH);
  };

  const handleResizeKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      applyWidth(effectiveWidth + 24);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      applyWidth(effectiveWidth - 24);
    } else if (e.key === 'Home') {
      e.preventDefault();
      applyWidth(MIN_AGENT_PANEL_WIDTH);
    } else if (e.key === 'End') {
      e.preventDefault();
      applyWidth(maxAllowedWidth);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      applyWidth(DEFAULT_AGENT_PANEL_WIDTH);
    }
  };

  return (
    <>
      {/* Mobile / Tablet backdrop */}
      <div
        onClick={onClose}
        className="fixed inset-0 bg-black/30 z-40 lg:hidden"
        aria-hidden="true"
      />

      <aside
        style={{ width: `${effectiveWidth}px` }}
        className="fixed right-0 top-0 bottom-0 z-50 max-w-full h-dvh lg:relative lg:z-auto lg:h-full bg-white border-l border-[#E2E8F0] flex flex-col shrink-0 shadow-2xl lg:shadow-none"
      >
        {/* Left-edge Resize Handle */}
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Thay đổi kích thước bảng trợ lý AI"
          aria-valuemin={MIN_AGENT_PANEL_WIDTH}
          aria-valuemax={maxAllowedWidth}
          aria-valuenow={effectiveWidth}
          tabIndex={0}
          title="Kéo để thay đổi kích thước · Nhấn đúp để đặt lại"
          onPointerDown={handleResizePointerDown}
          onDoubleClick={handleResizeDoubleClick}
          onKeyDown={handleResizeKeyDown}
          className="absolute -left-1.5 top-0 bottom-0 w-3 z-20 cursor-col-resize group touch-none flex items-center justify-center focus:outline-none"
        >
          <span
            className={`w-[3px] h-full transition-colors ${
              isResizing
                ? 'bg-[#2563EB]'
                : 'bg-transparent group-hover:bg-[#2563EB]/60 group-focus-visible:bg-[#2563EB]'
            }`}
          />
          <span
            className={`absolute w-1 h-8 rounded-full transition-opacity ${
              isResizing
                ? 'bg-[#2563EB] opacity-100'
                : 'bg-[#94A3B8] opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100'
            }`}
          />
        </div>

        {/* Drawer Header */}
        <div className="h-16 px-4 border-b border-[#E2E8F0] flex items-center justify-between gap-2 shrink-0 bg-[#F8FAFC]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#2563EB] text-white flex items-center justify-center shrink-0">
              <Bot className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold text-[#0F172A] truncate">Trợ lý AI Hệ thống</div>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {messages.length > 0 && (
              <button
                type="button"
                onClick={onClearHistory}
                title="Xoá lịch sử trò chuyện"
                className="p-2 rounded-lg text-[#64748B] hover:text-red-600 hover:bg-red-50 transition-colors"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              title="Đóng bảng trợ lý"
              className="p-2 rounded-lg text-[#64748B] hover:text-[#0F172A] hover:bg-slate-200/70 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Unconfigured Status Banner */}
        {status && !status.configured && (
          <div className="mx-3 mt-3 p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <div className="font-bold">Chưa kết nối được máy chủ Agent API</div>
              <p className="mt-0.5 text-amber-800">
                Kiểm tra dịch vụ <code className="font-mono">project/agent-api</code> và biến môi trường{' '}
                <code className="font-mono">AGY_REMOTE_URL</code> trên máy chủ backend.
              </p>
            </div>
          </div>
        )}

        {/* Chat Messages Area */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-4 bg-[#F8FAFC]/60">
          {messages.length === 0 ? (
            <div className="space-y-4 pt-2">

              <div className="space-y-2">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B] px-1">
                  Gợi ý nhanh
                </div>
                {STARTER_PROMPTS.map((prompt, idx) => (
                  <button
                    key={idx}
                    type="button"
                    disabled={isSending}
                    onClick={() => onSendMessage(prompt)}
                    className="w-full text-left px-3.5 py-2.5 rounded-xl bg-white border border-[#E2E8F0] hover:border-[#2563EB] hover:bg-blue-50/40 text-xs text-[#334155] transition-colors shadow-xs disabled:opacity-50"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => {
              const isUser = msg.role === 'USER';
              const parsedBlocks = !isUser ? parseAgentMessageBlocks(msg.content) : undefined;
              const markdownTables = extractMarkdownTables(parsedBlocks);
              const containsTable = markdownTables.length > 0;
              return (
                <div key={msg.id} className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}>
                  <div
                    className={`min-w-0 rounded-2xl px-3.5 py-2.5 shadow-xs ${
                      !isUser && containsTable ? 'w-full max-w-[96%]' : 'max-w-[92%]'
                    } ${
                      isUser
                        ? 'bg-[#2563EB] text-white rounded-br-sm'
                        : msg.isError
                        ? 'bg-red-50 border border-red-200 text-red-800 rounded-bl-sm'
                        : 'bg-white border border-[#E2E8F0] text-[#0F172A] rounded-bl-sm'
                    }`}
                  >
                    <SafeMessageBody
                      content={msg.content}
                      isUser={isUser}
                      precomputedBlocks={parsedBlocks}
                    />

                    {!isUser && !msg.isError && (
                      <ExportDatasetsBar
                        exportDatasets={msg.exportDatasets}
                        markdownTables={markdownTables}
                        containsTable={containsTable}
                      />
                    )}

                    {!isUser && msg.toolTraces && msg.toolTraces.length > 0 && (
                      <ToolTraceDisclosure traces={msg.toolTraces} />
                    )}

                    {!isUser &&
                      msg.actions?.map((card) =>
                        isPopupAction(card.action) ? (
                          <PopupActionStatusBanner
                            key={card.action.actionId}
                            card={card}
                            activeTab={activeTab}
                            onOpenPopup={() => onOpenInsertForm(msg.id, card)}
                            onNavigateTab={onNavigateTab}
                          />
                        ) : (
                          <ActionConfirmationCard
                            key={card.action.actionId}
                            card={card}
                            activeTab={activeTab}
                            onConfirm={() => onConfirmAction(msg.id, card)}
                            onCancel={() => onCancelAction(msg.id, card.action.actionId)}
                            onNavigateTab={onNavigateTab}
                          />
                        )
                      )}
                  </div>
                  {!isUser && msg.latencyMs !== undefined && (
                    <span className="mt-1 px-1 text-[10px] text-[#94A3B8]">
                      {(msg.latencyMs / 1000).toFixed(1)}s
                    </span>
                  )}
                </div>
              );
            })
          )}

          {isSending && (
            <div className="flex items-start">
              <div className="px-3.5 py-2.5 rounded-2xl rounded-bl-sm bg-white border border-[#E2E8F0] shadow-xs flex items-center gap-2 text-xs text-[#475569]">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#2563EB]" />
                <span>Đang xử lý qua agy CLI &amp; truy vấn dữ liệu...</span>
              </div>
            </div>
          )}
        </div>

        {/* Composer Footer */}
        <form onSubmit={handleSubmit} className="p-3 border-t border-[#E2E8F0] bg-white space-y-2 shrink-0">
          <div className="flex items-center justify-between text-[11px] text-[#64748B] px-1">
            <span>
              Ngữ cảnh trang: <strong className="text-[#0F172A]">{activeTabLabel}</strong>
            </span>
            <span>Enter gửi · Shift+Enter xuống dòng</span>
          </div>

          <div className="flex items-end gap-2">
            <textarea
              rows={2}
              value={draft}
              disabled={isSending}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSubmit();
                }
              }}
              placeholder="Nhập câu hỏi hoặc yêu cầu thao tác..."
              className="flex-1 resize-none border border-[#CBD5E1] focus:border-[#2563EB] focus:outline-none rounded-xl px-3 py-2 text-xs bg-[#F8FAFC] text-[#0F172A] disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={!draft.trim() || isSending}
              className="h-10 px-3.5 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white disabled:opacity-50 inline-flex items-center justify-center transition-colors shrink-0"
              title="Gửi tin nhắn"
            >
              {isSending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            </button>
          </div>
        </form>
      </aside>
    </>
  );
}
