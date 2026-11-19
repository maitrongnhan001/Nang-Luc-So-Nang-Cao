package vn.edu.ctu.distributed.service;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.ctu.distributed.common.BusinessRuleException;
import vn.edu.ctu.distributed.common.PagedResponse;
import vn.edu.ctu.distributed.common.ResourceNotFoundException;
import vn.edu.ctu.distributed.domain.Student;
import vn.edu.ctu.distributed.domain.TuitionContract;
import vn.edu.ctu.distributed.repository.StudentRepository;
import vn.edu.ctu.distributed.repository.EnrollmentGradeRepository;
import vn.edu.ctu.distributed.domain.EnrollmentGrade;
import java.util.Map;
import vn.edu.ctu.distributed.repository.TuitionContractRepository;
import vn.edu.ctu.distributed.web.dto.ContractDtos.*;

import java.time.Instant;
import java.util.List;

@Service
public class ContractService {

    private final TuitionContractRepository contractRepository;
    private final StudentRepository studentRepository;

    private final EnrollmentGradeRepository enrollmentGradeRepository;

    public ContractService(
            TuitionContractRepository contractRepository,
            StudentRepository studentRepository,
            EnrollmentGradeRepository enrollmentGradeRepository
    ) {
        this.contractRepository = contractRepository;
        this.studentRepository = studentRepository;
        this.enrollmentGradeRepository = enrollmentGradeRepository;
    }

    @Transactional(readOnly = true)
    public ContractSummaryResponse getSummary(String semester) {
        List<TuitionContract> all = contractRepository.findAll();
        long totalReceivable = 0L;
        long totalCollected = 0L;
        long totalDebt = 0L;
        long totalScholarship = 0L;

        for (TuitionContract c : all) {
            if (semester != null && !semester.isBlank() && !c.getSemester().contains(semester)) {
                continue;
            }
            totalReceivable += c.getTuitionAmount();
            totalCollected += c.getPaidAmount();
            totalDebt += c.getAmountDue();
            totalScholarship += c.getScholarshipDeduction();
        }
        return new ContractSummaryResponse(totalReceivable, totalCollected, totalDebt, totalScholarship);
    }

    @Transactional(readOnly = true)
    public PagedResponse<ContractResponse> searchContracts(
            String semester,
            Integer deptId,
            String paymentStatus,
            String q,
            int page,
            int size
    ) {
        int safeSize = Math.min(Math.max(size, 1), 100);
        int safePage = Math.max(page, 0);
        Page<TuitionContract> result = contractRepository.searchContracts(
                semester,
                deptId,
                paymentStatus,
                q,
                PageRequest.of(safePage, safeSize, Sort.by(Sort.Direction.ASC, "contractCode"))
        );

        List<ContractResponse> items = result.getContent().stream()
                .map(this::toDto)
                .toList();

        return new PagedResponse<>(
                items,
                result.getNumber(),
                result.getSize(),
                result.getTotalElements(),
                result.getTotalPages()
        );
    }

    @Transactional(readOnly = true)
    public Map<String, Object> calculateTuition(String studentId, String semester) {
        Student student = studentRepository.findById(studentId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Không tìm thấy sinh viên với mã: " + studentId,
                        "Student not found: " + studentId
                ));

        List<EnrollmentGrade> grades = enrollmentGradeRepository
                .findByStudent_StudentIdOrderBySemesterDescCourse_CourseIdAsc(studentId);

        String semFilter = (semester != null && !semester.isBlank()) ? semester.trim() : "";
        List<EnrollmentGrade> semesterGrades = grades.stream()
                .filter(g -> semFilter.isEmpty() || (g.getSemester() != null && g.getSemester().contains(semFilter)))
                .toList();

        int credits = 0;
        List<EnrollmentGrade> targetList = !semesterGrades.isEmpty() ? semesterGrades : grades;
        for (EnrollmentGrade g : targetList) {
            credits += (g.getCourse() != null && g.getCourse().getCredits() != null) ? g.getCourse().getCredits() : 3;
        }

        if (credits == 0) {
            credits = 15;
        }

        long pricePerCredit = 2000000L;
        long tuitionAmount = credits * pricePerCredit;

        return Map.of(
                "studentId", studentId,
                "semester", semester != null ? semester : "2024 - 2025 HK1",
                "credits", credits,
                "pricePerCredit", pricePerCredit,
                "tuitionAmount", tuitionAmount
        );
    }
    @Transactional
    public ContractResponse createContract(CreateContractRequest req) {
        Student student = studentRepository.findById(req.studentId())
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Không tìm thấy sinh viên với mã: " + req.studentId(),
                        "Student not found: " + req.studentId()
                ));

        long tuition = req.tuitionAmount();
        long scholarship = req.scholarshipDeduction() != null ? req.scholarshipDeduction() : 0L;
        long paid = req.paidAmount() != null ? req.paidAmount() : 0L;

        if (scholarship > tuition) {
            throw new BusinessRuleException(
                    "Số tiền học bổng không được lớn hơn tổng học phí",
                    "Scholarship deduction cannot exceed tuition amount"
            );
        }

        long netPayable = tuition - scholarship;
        if (paid > netPayable) {
            throw new BusinessRuleException(
                    "Số tiền đã nộp không được lớn hơn học phí phải nộp",
                    "Paid amount cannot exceed net payable tuition"
            );
        }

        long amountDue = netPayable - paid;
        String status;
        if (amountDue == 0) {
            status = "PAID";
        } else if (paid > 0) {
            status = "PARTIAL";
        } else {
            status = "PENDING";
        }

        long count = contractRepository.count() + 1;
        String contractCode = String.format("HDHP-2025-%04d", count);

        TuitionContract contract = new TuitionContract();
        contract.setContractCode(contractCode);
        contract.setStudent(student);
        contract.setSemester(req.semester().trim());
        contract.setTuitionAmount(tuition);
        contract.setScholarshipDeduction(scholarship);
        contract.setPaidAmount(paid);
        contract.setAmountDue(amountDue);
        contract.setPaymentStatus(status);
        contract.setContractDate(Instant.now());
        contract.setUpdatedAt(Instant.now());

        TuitionContract saved = contractRepository.save(contract);
        return toDto(saved);
    }

    @Transactional
    public ContractResponse updatePaymentStatus(Long contractId, UpdateContractPaymentRequest req) {
        TuitionContract contract = contractRepository.findById(contractId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Không tìm thấy hợp đồng học phí với mã: " + contractId,
                        "Contract not found: " + contractId
                ));

        long netPayable = contract.getTuitionAmount() - contract.getScholarshipDeduction();
        String newStatus = req.paymentStatus();

        if ("PAID".equals(newStatus)) {
            contract.setPaidAmount(netPayable);
            contract.setAmountDue(0L);
        } else if (req.paidAmount() != null) {
            if (req.paidAmount() > netPayable) {
                throw new BusinessRuleException(
                        "Số tiền thanh toán vượt quá số tiền còn nợ",
                        "Paid amount exceeds net payable amount"
                );
            }
            contract.setPaidAmount(req.paidAmount());
            contract.setAmountDue(netPayable - req.paidAmount());
        } else if ("PENDING".equals(newStatus) || "OVERDUE".equals(newStatus)) {
            contract.setPaidAmount(0L);
            contract.setAmountDue(netPayable);
        }

        contract.setPaymentStatus(newStatus);
        contract.setUpdatedAt(Instant.now());

        TuitionContract saved = contractRepository.save(contract);
        return toDto(saved);
    }

    @Transactional
    public ContractResponse updateContract(Long contractId, UpdateContractRequest req) {
        TuitionContract contract = contractRepository.findById(contractId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Không tìm thấy hợp đồng học phí với mã: " + contractId,
                        "Contract not found: " + contractId
                ));

        long tuition = req.tuitionAmount();
        long scholarship = req.scholarshipDeduction() != null ? req.scholarshipDeduction() : 0L;
        long paid = req.paidAmount() != null ? req.paidAmount() : 0L;

        if (scholarship > tuition) {
            throw new BusinessRuleException(
                    "Số tiền học bổng không được lớn hơn tổng học phí",
                    "Scholarship deduction cannot exceed tuition amount"
            );
        }

        long netPayable = tuition - scholarship;
        if (paid > netPayable) {
            throw new BusinessRuleException(
                    "Số tiền đã nộp không được lớn hơn học phí phải nộp",
                    "Paid amount cannot exceed net payable tuition"
            );
        }

        long amountDue = netPayable - paid;
        String status = req.paymentStatus();
        if (status == null || status.isBlank()) {
            if (amountDue == 0) {
                status = "PAID";
            } else if (paid > 0) {
                status = "PARTIAL";
            } else {
                status = "PENDING";
            }
        } else if ("PAID".equals(status)) {
            paid = netPayable;
            amountDue = 0L;
        }

        contract.setSemester(req.semester().trim());
        contract.setTuitionAmount(tuition);
        contract.setScholarshipDeduction(scholarship);
        contract.setPaidAmount(paid);
        contract.setAmountDue(amountDue);
        contract.setPaymentStatus(status);
        contract.setUpdatedAt(Instant.now());

        TuitionContract saved = contractRepository.save(contract);
        return toDto(saved);
    }

    private ContractResponse toDto(TuitionContract c) {
        return new ContractResponse(
                c.getContractId(),
                c.getContractCode(),
                c.getStudent().getStudentId(),
                c.getStudent().getFullName(),
                c.getStudent().getDepartment().getDeptId(),
                c.getStudent().getDepartment().getDeptName(),
                c.getSemester(),
                c.getTuitionAmount(),
                c.getScholarshipDeduction(),
                c.getPaidAmount(),
                c.getAmountDue(),
                c.getPaymentStatus(),
                c.getContractDate(),
                c.getUpdatedAt()
        );
    }
}
