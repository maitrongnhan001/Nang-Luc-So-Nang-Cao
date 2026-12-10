package vn.edu.ctu.distributed.service;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.ctu.distributed.common.AppConstants;
import vn.edu.ctu.distributed.common.BusinessRuleException;
import vn.edu.ctu.distributed.common.PagedResponse;
import vn.edu.ctu.distributed.common.ResourceNotFoundException;
import vn.edu.ctu.distributed.common.SemesterCalendar;
import vn.edu.ctu.distributed.domain.Student;
import vn.edu.ctu.distributed.domain.TuitionContract;
import vn.edu.ctu.distributed.repository.StudentRepository;
import vn.edu.ctu.distributed.repository.EnrollmentGradeRepository;
import vn.edu.ctu.distributed.domain.EnrollmentGrade;
import java.util.Map;
import vn.edu.ctu.distributed.repository.TuitionContractRepository;
import vn.edu.ctu.distributed.web.dto.ContractDtos.*;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

@Service
public class ContractService {

    // Due date = semester end from SemesterCalendar (HK1/HK2 inside start year Y).

    private final TuitionContractRepository contractRepository;
    private final StudentRepository studentRepository;
    private final EnrollmentGradeRepository enrollmentGradeRepository;
    private final JdbcTemplate jdbcTemplate;

    public ContractService(
            TuitionContractRepository contractRepository,
            StudentRepository studentRepository,
            EnrollmentGradeRepository enrollmentGradeRepository,
            JdbcTemplate jdbcTemplate
    ) {
        this.contractRepository = contractRepository;
        this.studentRepository = studentRepository;
        this.enrollmentGradeRepository = enrollmentGradeRepository;
        this.jdbcTemplate = jdbcTemplate;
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
    public List<ContractCourseItem> getContractCourses(Long contractId) {
        TuitionContract contract = contractRepository.findById(contractId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Không tìm thấy hợp đồng học phí với mã: " + contractId,
                        "Contract not found: " + contractId
                ));

        String studentId = contract.getStudent().getStudentId();
        String semClean = contract.getSemester() != null ? contract.getSemester().trim() : "";

        List<EnrollmentGrade> grades = enrollmentGradeRepository
                .findByStudent_StudentIdOrderBySemesterDescCourse_CourseIdAsc(studentId);

        return grades.stream()
                .filter(g -> g.getSemester() != null && g.getSemester().trim().equals(semClean))
                .filter(g -> g.getCourse() != null && !"CANCELLED".equals(g.getCourse().getStatusForSemester(g.getSemester())))
                .map(g -> {
                    int credits = g.getCourse().getCredits() != null ? g.getCourse().getCredits() : AppConstants.DEFAULT_COURSE_CREDITS;
                    long price = AppConstants.TUITION_PRICE_PER_CREDIT;
                    return new ContractCourseItem(
                            g.getCourse().getCourseId(),
                            g.getCourse().getCourseName(),
                            credits,
                            price,
                            (long) credits * price
                    );
                })
                .toList();
    }

    @Transactional
    public void syncContractForStudentAndSemester(String studentId, String semester) {
        if (studentId == null || semester == null || semester.isBlank()) {
            return;
        }
        String semClean = semester.trim();
        Integer semesterId = resolveSemesterId(semClean);

        List<EnrollmentGrade> grades = enrollmentGradeRepository
                .findByStudent_StudentIdOrderBySemesterDescCourse_CourseIdAsc(studentId)
                .stream()
                .filter(g -> g.getSemester() != null && g.getSemester().trim().equals(semClean))
                .filter(g -> g.getCourse() != null && !"CANCELLED".equals(g.getCourse().getStatusForSemester(g.getSemester())))
                .toList();

        int totalCredits = 0;
        for (EnrollmentGrade g : grades) {
            totalCredits += (g.getCourse().getCredits() != null) ? g.getCourse().getCredits() : AppConstants.DEFAULT_COURSE_CREDITS;
        }
        long pricePerCredit = AppConstants.TUITION_PRICE_PER_CREDIT;
        long expectedTuition = (long) totalCredits * pricePerCredit;

        List<TuitionContract> existingContracts = contractRepository
                .findByStudent_StudentId(studentId)
                .stream()
                .filter(c -> c.getSemester() != null && c.getSemester().trim().equals(semClean))
                .toList();

        if (totalCredits == 0) {
            for (TuitionContract c : existingContracts) {
                contractRepository.delete(c);
            }
        } else {
            if (!existingContracts.isEmpty()) {
                TuitionContract contract = existingContracts.get(0);
                long scholarship = contract.getScholarshipDeduction() != null ? contract.getScholarshipDeduction() : 0L;
                long paid = contract.getPaidAmount() != null ? contract.getPaidAmount() : 0L;
                // Cap scholarship+paid to tuition when syncing credits so DB CHECK still holds
                if (scholarship + paid > expectedTuition) {
                    scholarship = Math.min(scholarship, expectedTuition);
                    paid = Math.min(paid, Math.max(0, expectedTuition - scholarship));
                    contract.setScholarshipDeduction(scholarship);
                    contract.setPaidAmount(paid);
                }
                contract.setSemesterId(semesterId);
                applyAmountsAndStatus(contract, expectedTuition, scholarship, paid, semClean);
                contract.setUpdatedAt(Instant.now());
                contractRepository.save(contract);

                for (int i = 1; i < existingContracts.size(); i++) {
                    contractRepository.delete(existingContracts.get(i));
                }
            } else {
                Student student = studentRepository.findById(studentId).orElse(null);
                if (student != null) {
                    long cCount = contractRepository.count() + 1;
                    String contractCode = String.format("HDHP-%d-%04d", java.time.LocalDate.now().getYear(), cCount);
                    TuitionContract contract = new TuitionContract();
                    contract.setContractCode(contractCode);
                    contract.setStudent(student);
                    contract.setSemester(semClean);
                    contract.setSemesterId(semesterId);
                    applyAmountsAndStatus(contract, expectedTuition, 0L, 0L, semClean);
                    contract.setContractDate(Instant.now());
                    contract.setUpdatedAt(Instant.now());
                    contractRepository.save(contract);
                }
            }
        }
    }

    @Transactional(readOnly = true)
    public Map<String, Object> calculateTuition(String studentId, String semester) {
        studentRepository.findById(studentId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Không tìm thấy sinh viên với mã: " + studentId,
                        "Student not found: " + studentId
                ));

        List<EnrollmentGrade> grades = enrollmentGradeRepository
                .findByStudent_StudentIdOrderBySemesterDescCourse_CourseIdAsc(studentId);

        String semFilter = (semester != null && !semester.isBlank()) ? semester.trim() : "";
        List<EnrollmentGrade> semesterGrades = grades.stream()
                .filter(g -> semFilter.isEmpty() || (g.getSemester() != null && g.getSemester().trim().equals(semFilter)))
                .filter(g -> g.getCourse() != null && !"CANCELLED".equals(g.getCourse().getStatusForSemester(g.getSemester())))
                .toList();

        int credits = 0;
        for (EnrollmentGrade g : semesterGrades) {
            credits += (g.getCourse() != null && g.getCourse().getCredits() != null) ? g.getCourse().getCredits() : AppConstants.DEFAULT_COURSE_CREDITS;
        }

        long pricePerCredit = AppConstants.TUITION_PRICE_PER_CREDIT;
        long tuitionAmount = (long) credits * pricePerCredit;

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
        validatePaidPlusScholarship(tuition, scholarship, paid);

        long count = contractRepository.count() + 1;
        String contractCode = String.format("HDHP-2025-%04d", count);

        String semClean = req.semester().trim();
        TuitionContract contract = new TuitionContract();
        contract.setContractCode(contractCode);
        contract.setStudent(student);
        contract.setSemester(semClean);
        contract.setSemesterId(resolveSemesterId(semClean));
        applyAmountsAndStatus(contract, tuition, scholarship, paid, semClean);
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

        long tuition = contract.getTuitionAmount() != null ? contract.getTuitionAmount() : 0L;
        long scholarship = contract.getScholarshipDeduction() != null ? contract.getScholarshipDeduction() : 0L;
        long netPayable = Math.max(0, tuition - scholarship);
        long paid = contract.getPaidAmount() != null ? contract.getPaidAmount() : 0L;
        String requested = req.paymentStatus();

        // Quick-pay helpers adjust amounts only; status is always auto-derived afterwards.
        if ("PAID".equals(requested)) {
            paid = netPayable;
        } else if (req.paidAmount() != null) {
            paid = req.paidAmount();
        } else if ("PENDING".equals(requested) || "OVERDUE".equals(requested)) {
            paid = 0L;
        }

        validatePaidPlusScholarship(tuition, scholarship, paid);
        applyAmountsAndStatus(contract, tuition, scholarship, paid, contract.getSemester());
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
        validatePaidPlusScholarship(tuition, scholarship, paid);

        String semester = (req.semester() != null && !req.semester().isBlank())
                ? req.semester().trim()
                : contract.getSemester();
        contract.setSemester(semester);
        contract.setSemesterId(resolveSemesterId(semester));
        applyAmountsAndStatus(contract, tuition, scholarship, paid, semester);
        contract.setUpdatedAt(Instant.now());

        TuitionContract saved = contractRepository.save(contract);
        return toDto(saved);
    }

    private Integer resolveSemesterId(String semester) {
        List<Integer> ids = jdbcTemplate.query(
                "SELECT id_hoc_ky FROM hoc_ky WHERE ma_hoc_ky = ?",
                (rs, rowNum) -> rs.getInt("id_hoc_ky"),
                semester
        );
        if (ids.isEmpty()) {
            throw new BusinessRuleException(
                    "Không tìm thấy học kỳ: " + semester,
                    "Semester not found: " + semester
            );
        }
        return ids.get(0);
    }

    private void validatePaidPlusScholarship(long tuition, long scholarship, long paid) {
        if (scholarship < 0 || paid < 0 || tuition < 0) {
            throw new BusinessRuleException(
                    "Số tiền học phí / miễn giảm / đã đóng không được âm",
                    "Tuition, scholarship, and paid amounts must be non-negative"
            );
        }
        if (scholarship + paid > tuition) {
            throw new BusinessRuleException(
                    "Số tiền đã đóng + miễn giảm không được lớn hơn tổng học phí",
                    "Paid amount plus scholarship deduction cannot exceed tuition amount"
            );
        }
    }

    /**
     * Apply amounts and auto-derive payment status:
     * PAID when paid + scholarship = tuition;
     * OVERDUE when past dueDate and still unpaid in full;
     * PARTIAL when paid > 0 and not fully covered;
     * PENDING when paid = 0 and not overdue.
     */
    private void applyAmountsAndStatus(
            TuitionContract contract,
            long tuition,
            long scholarship,
            long paid,
            String semester
    ) {
        long amountDue = Math.max(0, tuition - scholarship - paid);
        contract.setTuitionAmount(tuition);
        contract.setScholarshipDeduction(scholarship);
        contract.setPaidAmount(paid);
        contract.setAmountDue(amountDue);
        applySemesterDueDate(contract, semester);
        contract.setPaymentStatus(resolvePaymentStatus(tuition, scholarship, paid, contract.getDueDate()));
    }

    private String resolvePaymentStatus(long tuition, long scholarship, long paid, LocalDate dueDate) {
        if (paid + scholarship >= tuition) {
            return "PAID";
        }
        boolean overdue = dueDate != null && LocalDate.now().isAfter(dueDate);
        if (overdue) {
            return "OVERDUE";
        }
        if (paid > 0) {
            return "PARTIAL";
        }
        return "PENDING";
    }

    private void applySemesterDueDate(TuitionContract contract, String semester) {
        LocalDate dueDate = endOfSemester(semester);
        if (dueDate != null) {
            contract.setDueDate(dueDate);
        }
    }

    private LocalDate endOfSemester(String semester) {
        return SemesterCalendar.endOf(semester);
    }

    private ContractResponse toDto(TuitionContract c) {
        LocalDate dueDate = c.getDueDate() != null ? c.getDueDate() : endOfSemester(c.getSemester());
        long tuition = c.getTuitionAmount() != null ? c.getTuitionAmount() : 0L;
        long scholarship = c.getScholarshipDeduction() != null ? c.getScholarshipDeduction() : 0L;
        long paid = c.getPaidAmount() != null ? c.getPaidAmount() : 0L;
        String paymentStatus = resolvePaymentStatus(tuition, scholarship, paid, dueDate);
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
                paymentStatus,
                dueDate,
                c.getContractDate(),
                c.getUpdatedAt()
        );
    }
}
