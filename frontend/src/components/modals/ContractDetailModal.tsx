import { BookOpen, CheckCircle2, FileText, Loader2, X } from 'lucide-react';
import { ContractCourseItem, ContractItem } from '../../api/client';
import { formatDateTime, formatVnd } from '../../utils/formatters';

export type { ContractCourseItem };

interface ContractDetailModalProps {
  detailContract: ContractItem | null;
  contractCourses: ContractCourseItem[];
  loadingContractDetails: boolean;
  onClose: () => void;
  onQuickPayContract: (contract: ContractItem) => void;
}

export function ContractDetailModal({
  detailContract,
  contractCourses,
  loadingContractDetails,
  onClose,
  onQuickPayContract,
}: ContractDetailModalProps) {
  if (!detailContract) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6 w-full max-w-3xl space-y-4 shadow-2xl my-8 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3.5">
          <div>
            <h3 className="text-xl font-bold text-[#0F172A] flex items-center gap-2">
              <FileText className="w-5 h-5 text-[#2563EB]" />
              <span>Chi tiết Hợp đồng Học phí: {detailContract.contractCode}</span>
            </h3>
            <p className="text-xs text-[#64748B] mt-0.5">
              Đồng bộ chuẩn giao dịch phân tán ACID trên YugabyteDB &amp; Phân rã danh mục học phần
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-100 text-[#64748B] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Student & Semester Info */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
          <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
            <div className="text-xs font-medium text-[#64748B]">Sinh viên</div>
            <div className="font-bold text-[#0F172A] text-base mt-0.5">
              {detailContract.fullName}
            </div>
            <div className="flex items-center gap-2 mt-1">
              <span className="text-xs font-semibold text-[#2563EB] bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                {detailContract.studentId}
              </span>
              <span className="text-xs text-[#475569]">{detailContract.deptName}</span>
            </div>
          </div>
          <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex flex-col justify-between">
            <div>
              <div className="text-xs font-medium text-[#64748B]">Học kỳ áp dụng</div>
              <div className="font-bold text-[#0F172A] text-base mt-0.5">
                {detailContract.semester}
              </div>
            </div>
            <div className="mt-2 flex items-center justify-between">
              <span className="text-xs text-[#64748B]">Trạng thái thanh toán:</span>
              <span
                className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap ${
                  detailContract.paymentStatus === 'PAID'
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : detailContract.paymentStatus === 'PARTIAL'
                    ? 'bg-blue-50 text-[#2563EB] border border-blue-200'
                    : detailContract.paymentStatus === 'PENDING'
                    ? 'bg-amber-50 text-amber-700 border border-amber-200'
                    : 'bg-red-50 text-red-700 border border-red-200'
                }`}
              >
                {detailContract.paymentStatus === 'PAID'
                  ? 'Đã thanh toán'
                  : detailContract.paymentStatus === 'PARTIAL'
                  ? 'Thanh toán một phần'
                  : detailContract.paymentStatus === 'PENDING'
                  ? 'Chưa thanh toán'
                  : 'Quá hạn'}
              </span>
            </div>
          </div>
        </div>

        {/* Course Itemization Table */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-bold text-[#0F172A] flex items-center gap-1.5">
              <BookOpen className="w-4 h-4 text-[#2563EB]" />
              <span>Danh mục học phần tính học phí ({detailContract.semester})</span>
            </h4>
            <span className="text-xs font-medium text-[#2563EB] bg-blue-50 px-2.5 py-0.5 rounded-full border border-blue-200">
              Đơn giá: 2.000.000 đ / tín chỉ
            </span>
          </div>

          <div className="border border-[#E2E8F0] rounded-xl overflow-hidden shadow-xs">
            {loadingContractDetails ? (
              <div className="py-8 flex items-center justify-center gap-2 text-sm text-[#64748B]">
                <Loader2 className="w-4 h-4 animate-spin text-[#2563EB]" />
                <span>Đang tải thông tin học phần...</span>
              </div>
            ) : contractCourses.length === 0 ? (
              <div className="py-6 text-center text-sm text-[#64748B]">
                Chưa có học phần nào được ghi nhận cho sinh viên trong học kỳ này.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[560px] text-left border-collapse text-xs md:text-sm">
                  <thead>
                    <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#475569] font-semibold whitespace-nowrap">
                      <th className="py-2.5 px-3 text-center w-12">STT</th>
                      <th className="py-2.5 px-3">Mã HP</th>
                      <th className="py-2.5 px-3">Tên học phần</th>
                      <th className="py-2.5 px-3 text-center">Số tín chỉ</th>
                      <th className="py-2.5 px-3 text-right">Đơn giá</th>
                      <th className="py-2.5 px-3 text-right">Thành tiền</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {contractCourses.map((item, idx) => (
                      <tr key={item.courseId + idx} className="hover:bg-slate-50 transition-colors">
                        <td className="py-2.5 px-3 text-center text-[#64748B] font-medium">
                          {idx + 1}
                        </td>
                        <td className="py-2.5 px-3 font-bold text-[#2563EB] whitespace-nowrap">
                          {item.courseId}
                        </td>
                        <td className="py-2.5 px-3 font-medium text-[#0F172A]">{item.courseName}</td>
                        <td className="py-2.5 px-3 text-center font-semibold text-[#0F172A] whitespace-nowrap">
                          {item.credits} TC
                        </td>
                        <td className="py-2.5 px-3 text-right text-[#475569] whitespace-nowrap">
                          {formatVnd(item.pricePerCredit)} đ
                        </td>
                        <td className="py-2.5 px-3 text-right font-bold text-[#0F172A] whitespace-nowrap">
                          {formatVnd(item.totalAmount)} đ
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-[#F8FAFC] border-t-2 border-[#CBD5E1] font-bold text-[#0F172A]">
                      <td
                        colSpan={3}
                        className="py-2.5 px-3 text-right uppercase text-xs tracking-wider"
                      >
                        Tổng cộng:
                      </td>
                      <td className="py-2.5 px-3 text-center text-[#2563EB] whitespace-nowrap">
                        {contractCourses.reduce((sum, c) => sum + c.credits, 0)} TC
                      </td>
                      <td className="py-2.5 px-3 text-right uppercase text-xs tracking-wider">
                        Tổng học phí học phần:
                      </td>
                      <td className="py-2.5 px-3 text-right text-[#2563EB] text-sm whitespace-nowrap">
                        {formatVnd(contractCourses.reduce((sum, c) => sum + c.totalAmount, 0))} đ
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Financial Summary */}
        <div className="rounded-xl border border-[#E2E8F0] p-4 bg-[#F8FAFC] space-y-2 text-sm">
          <div className="flex justify-between items-center">
            <span className="text-[#64748B]">Tổng học phí theo hợp đồng:</span>
            <span className="font-bold text-[#0F172A]">
              {formatVnd(detailContract.tuitionAmount)} VND
            </span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-[#64748B]">Miễn giảm / Học bổng:</span>
            <span className="font-semibold text-[#2563EB]">
              -{formatVnd(detailContract.scholarshipDeduction)} VND
            </span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-[#64748B]">Số tiền đã thanh toán:</span>
            <span className="font-semibold text-emerald-700">
              {formatVnd(detailContract.paidAmount)} VND
            </span>
          </div>
          <div className="border-t border-[#E2E8F0] pt-2 flex justify-between items-center">
            <span className="font-bold text-[#0F172A] text-base">Số tiền còn lại phải đóng:</span>
            <span className="font-extrabold text-red-600 text-lg">
              {formatVnd(detailContract.amountDue)} VND
            </span>
          </div>
        </div>

        {/* Timestamps */}
        <div className="flex items-center justify-between text-xs text-[#64748B] pt-0.5">
          <span>Ngày lập: {formatDateTime(detailContract.contractDate)}</span>
          <span>Cập nhật: {formatDateTime(detailContract.updatedAt)}</span>
        </div>

        {/* Actions */}
        <div className="flex justify-end gap-2 pt-2 border-t border-[#E2E8F0]">
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-lg text-sm font-semibold bg-slate-100 text-[#334155] hover:bg-slate-200 transition-colors"
          >
            Đóng
          </button>
          {(detailContract.paymentStatus === 'PENDING' ||
            detailContract.paymentStatus === 'PARTIAL' ||
            detailContract.paymentStatus === 'OVERDUE') && (
            <button
              onClick={() => {
                const c = detailContract;
                onClose();
                onQuickPayContract(c);
              }}
              className="px-5 py-2 rounded-lg text-sm font-semibold bg-[#2563EB] text-white hover:bg-blue-700 transition-colors inline-flex items-center gap-1.5"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>
                {detailContract.paymentStatus === 'PENDING' ? 'Tất toán ngay' : 'Thu tiền tiếp'}
              </span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
