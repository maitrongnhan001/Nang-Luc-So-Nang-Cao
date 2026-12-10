import { Edit3, Eye, Plus, Search } from 'lucide-react';
import { ContractItem, ContractSummary } from '../../api/client';
import { formatVnd } from '../../utils/formatters';

interface ContractsPageProps {
  contractSummary: ContractSummary;
  contracts: ContractItem[];
  contractYearFilter: string;
  contractSemesterFilter: string;
  academicYears: Array<{ id: number; name: string }>;
  onYearFilterChange: (value: string) => void;
  onSemesterFilterChange: (value: string) => void;
  contractStatusFilter: string;
  onStatusFilterChange: (value: string) => void;
  contractQuery: string;
  onQueryChange: (value: string) => void;
  onRefresh: () => void;
  onOpenCreateModal: () => void;
  onViewDetail: (contract: ContractItem) => void;
  onEditContract: (contract: ContractItem) => void;
  onQuickPayContract: (contract: ContractItem) => void;
}

export function ContractsPage({
  contractSummary,
  contracts,
  contractYearFilter,
  contractSemesterFilter,
  academicYears,
  onYearFilterChange,
  onSemesterFilterChange,
  contractStatusFilter,
  onStatusFilterChange,
  contractQuery,
  onQueryChange,
  onRefresh,
  onOpenCreateModal,
  onViewDetail,
  onEditContract,
  onQuickPayContract,
}: ContractsPageProps) {
  const yearOptions =
    academicYears.length > 0
      ? academicYears.map((y) => (
          <option key={y.id} value={y.name}>
            Năm {y.name}
          </option>
        ))
      : (
          <>
            <option value="2026 - 2027">Năm 2026 - 2027</option>
            <option value="2025 - 2026">Năm 2025 - 2026</option>
            <option value="2024 - 2025">Năm 2024 - 2025</option>
            <option value="2023 - 2024">Năm 2023 - 2024</option>
          </>
        );

  const semesterOptions = contractYearFilter ? (
    <>
      <option value={`${contractYearFilter} HK1`}>Học kỳ 1 ({contractYearFilter})</option>
      <option value={`${contractYearFilter} HK2`}>Học kỳ 2 ({contractYearFilter})</option>
    </>
  ) : (
    academicYears.flatMap((y) => [
      <option key={`${y.id}-1`} value={`${y.name} HK1`}>
        Học kỳ 1 ({y.name})
      </option>,
      <option key={`${y.id}-2`} value={`${y.name} HK2`}>
        Học kỳ 2 ({y.name})
      </option>,
    ])
  );

  const handleYearSelect = (year: string) => {
    onYearFilterChange(year);
    if (!year) {
      onSemesterFilterChange('');
      return;
    }
    if (contractSemesterFilter.startsWith(year)) {
      return;
    }
    onSemesterFilterChange('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A]">Hợp đồng Học phí</h1>
          <p className="text-sm text-[#475569]">
            Quản lý học phí, miễn giảm học bổng và công nợ sinh viên theo từng học kỳ.
          </p>
        </div>

        <button
          onClick={onOpenCreateModal}
          className="bg-[#2563EB] hover:bg-blue-700 text-white px-4 py-2.5 rounded-xl text-sm font-semibold flex items-center gap-2 shadow-xs"
        >
          <Plus className="w-4 h-4" />
          <span>Tạo hợp đồng</span>
        </button>
      </div>

      {/* 4 Financial KPI Cards (VND) */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-xl border border-[#E2E8F0] shadow-xs">
          <div className="text-xs font-medium text-[#64748B]">Tổng phải thu</div>
          <div className="text-xl font-bold text-[#0F172A] mt-1">
            {formatVnd(contractSummary.totalReceivable)} <span className="text-xs font-normal">VND</span>
          </div>
        </div>
        <div className="bg-white p-5 rounded-xl border border-[#E2E8F0] shadow-xs">
          <div className="text-xs font-medium text-[#64748B]">Đã thu</div>
          <div className="text-xl font-bold text-emerald-600 mt-1">
            {formatVnd(contractSummary.totalCollected)} <span className="text-xs font-normal">VND</span>
          </div>
        </div>
        <div className="bg-white p-5 rounded-xl border border-[#E2E8F0] shadow-xs">
          <div className="text-xs font-medium text-[#64748B]">Còn công nợ</div>
          <div className="text-xl font-bold text-red-600 mt-1">
            {formatVnd(contractSummary.totalDebt)} <span className="text-xs font-normal">VND</span>
          </div>
        </div>
        <div className="bg-white p-5 rounded-xl border border-[#E2E8F0] shadow-xs">
          <div className="text-xs font-medium text-[#64748B]">Số tiền miễn giảm</div>
          <div className="text-xl font-bold text-[#2563EB] mt-1">
            {formatVnd(contractSummary.totalScholarship)} <span className="text-xs font-normal">VND</span>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white p-4 rounded-xl border border-[#E2E8F0] flex flex-wrap items-center gap-3">
        <select
          value={contractYearFilter}
          onChange={(e) => handleYearSelect(e.target.value)}
          className="border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm bg-[#F8FAFC] font-medium"
          title="Lọc năm học"
        >
          <option value="">Tất cả năm học</option>
          {yearOptions}
        </select>

        <select
          value={contractSemesterFilter}
          onChange={(e) => onSemesterFilterChange(e.target.value)}
          className="border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm bg-[#F8FAFC] font-medium"
          title="Lọc học kỳ"
        >
          <option value="">Tất cả học kỳ</option>
          {semesterOptions}
        </select>

        <select
          value={contractStatusFilter}
          onChange={(e) => onStatusFilterChange(e.target.value)}
          className="border border-[#E2E8F0] rounded-lg px-3 py-2 text-sm bg-[#F8FAFC]"
        >
          <option value="">Tất cả trạng thái thanh toán</option>
          <option value="PAID">Đã thanh toán</option>
          <option value="PARTIAL">Thanh toán một phần</option>
          <option value="PENDING">Chưa thanh toán</option>
          <option value="OVERDUE">Quá hạn</option>
        </select>

        <div className="relative flex-1 min-w-[260px]">
          <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-2.5" />
          <input
            type="text"
            value={contractQuery}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder="Tìm kiếm linh hoạt theo mã hợp đồng, mã SV hoặc họ tên..."
            className="w-full pl-9 pr-3 py-2 border border-[#E2E8F0] rounded-lg text-sm bg-[#F8FAFC]"
          />
        </div>
        <button
          onClick={onRefresh}
          className="px-4 py-2 bg-slate-100 hover:bg-slate-200 rounded-lg text-sm font-medium"
        >
          Làm mới
        </button>
      </div>

      {/* Contracts Table */}
      <div className="bg-white rounded-xl border border-[#E2E8F0] overflow-x-auto shadow-xs">
        <table className="w-full min-w-[1050px] text-left border-collapse text-xs">
          <thead>
            <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#475569] font-semibold text-xs whitespace-nowrap">
              <th className="py-2.5 px-3 whitespace-nowrap">Mã hợp đồng</th>
              <th className="py-2.5 px-3 whitespace-nowrap">Mã SV</th>
              <th className="py-2.5 px-3 whitespace-nowrap">Họ tên</th>
              <th className="py-2.5 px-3 whitespace-nowrap">Học kỳ</th>
              <th className="py-2.5 px-3 whitespace-nowrap">Hạn nộp</th>
              <th className="py-2.5 px-3 whitespace-nowrap text-right">Tổng học phí</th>
              <th className="py-2.5 px-3 whitespace-nowrap text-right">Miễn giảm</th>
              <th className="py-2.5 px-3 whitespace-nowrap text-right">Đã thanh toán</th>
              <th className="py-2.5 px-3 whitespace-nowrap text-right">Còn lại</th>
              <th className="py-2.5 px-3 whitespace-nowrap text-center">Trạng thái</th>
              <th className="py-2.5 px-3 whitespace-nowrap text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E8F0]">
            {contracts.map((c) => (
              <tr key={c.contractId} className="hover:bg-slate-50 transition-colors">
                <td className="py-2.5 px-3 font-bold text-[#2563EB] whitespace-nowrap">{c.contractCode}</td>
                <td className="py-2.5 px-3 font-medium whitespace-nowrap">{c.studentId}</td>
                <td className="py-2.5 px-3 font-medium text-[#0F172A] whitespace-nowrap">{c.fullName}</td>
                <td className="py-2.5 px-3 text-[#475569] whitespace-nowrap font-medium">{c.semester}</td>
                <td className="py-2.5 px-3 text-[#475569] whitespace-nowrap font-medium">
                  {c.dueDate ? c.dueDate : '—'}
                </td>
                <td className="py-2.5 px-3 whitespace-nowrap text-right font-medium">{formatVnd(c.tuitionAmount)}</td>
                <td className="py-2.5 px-3 text-[#2563EB] whitespace-nowrap text-right font-medium">{formatVnd(c.scholarshipDeduction)}</td>
                <td className="py-2.5 px-3 text-emerald-700 font-medium whitespace-nowrap text-right">{formatVnd(c.paidAmount)}</td>
                <td className="py-2.5 px-3 font-bold text-[#0F172A] whitespace-nowrap text-right">{formatVnd(c.amountDue)}</td>
                <td className="py-2.5 px-3 whitespace-nowrap text-center">
                  <span
                    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold whitespace-nowrap shrink-0 ${
                      c.paymentStatus === 'PAID'
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : c.paymentStatus === 'PARTIAL'
                        ? 'bg-blue-50 text-[#2563EB] border border-blue-200'
                        : c.paymentStatus === 'PENDING'
                        ? 'bg-amber-50 text-amber-700 border border-amber-200'
                        : 'bg-red-50 text-red-700 border border-red-200'
                    }`}
                  >
                    {c.paymentStatus === 'PAID'
                      ? 'Đã thanh toán'
                      : c.paymentStatus === 'PARTIAL'
                      ? 'Thanh toán một phần'
                      : c.paymentStatus === 'PENDING'
                      ? 'Chưa thanh toán'
                      : 'Quá hạn'}
                  </span>
                </td>
                <td className="py-2.5 px-3 text-right whitespace-nowrap">
                  <div className="inline-flex items-center justify-end gap-1.5 whitespace-nowrap">
                    {/* Detail Button */}
                    <button
                      onClick={() => onViewDetail(c)}
                      className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-[#334155] text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors"
                      title="Xem chi tiết hợp đồng"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Chi tiết</span>
                    </button>

                    {/* Edit Button */}
                    <button
                      onClick={() => onEditContract(c)}
                      className="px-2 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-[#2563EB] text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors"
                      title="Chỉnh sửa hợp đồng"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Sửa</span>
                    </button>

                    {/* Status-specific Action Button */}
                    {c.paymentStatus === 'PENDING' && (
                      <button
                        onClick={() => onQuickPayContract(c)}
                        className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
                      >
                        Tất toán
                      </button>
                    )}
                    {c.paymentStatus === 'PARTIAL' && (
                      <button
                        onClick={() => onQuickPayContract(c)}
                        className="px-2.5 py-1 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
                      >
                        Thu tiếp
                      </button>
                    )}
                    {c.paymentStatus === 'OVERDUE' && (
                      <button
                        onClick={() => onQuickPayContract(c)}
                        className="px-2.5 py-1 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
                      >
                        Thu nợ gấp
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
