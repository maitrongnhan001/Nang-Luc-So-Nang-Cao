package vn.edu.ctu.distributed.service;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.ctu.distributed.common.AppConstants;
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
import java.time.LocalDate;
import java.util.List;
import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Service
public class ContractService {

    // Matches frontend App.tsx semester calendar:
    // HK1 year Y-(Y+1) ends May 30 (Y+1); HK2 ends Dec 15 (Y+1).
    private static final Pattern SEMESTER_PATTERN = Pattern.compile(
            "^\\s*(\\d{4})\\s*-\\s*(\\d{4})\\s+(HK[12])\\s*$",
            Pattern.CASE_INSENSITIVE
    );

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
                contract.setTuitionAmount(expectedTuition);
                long scholarship = contract.getScholarshipDeduction() != null ? contract.getScholarshipDeduction() : 0L;
                long netPayable = Math.max(0, expectedTuition - scholarship);
                long paid = contract.getPaidAmount() != null ? contract.getPaidAmount() : 0L;
                long amountDue = Math.max(0, netPayable - paid);
                contract.setAmountDue(amountDue);

                if (amountDue == 0) {
                    contract.setPaymentStatus("PAID");
                } else if (paid > 0) {
                    contract.setPaymentStatus("PARTIAL");
                } else {
                    contract.setPaymentStatus("PENDING");
                }
                applySemesterDueDate(contract, semClean);
                refreshOverdueStatus(contract);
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
                    contract.setTuitionAmount(expectedTuition);
                    contract.setScholarshipDeduction(0L);
                    contract.setPaidAmount(0L);
                    contract.setAmountDue(expectedTuition);
                    contract.setPaymentStatus("PENDING");
                    applySemesterDueDate(contract, semClean);
                    refreshOverdueStatus(contract);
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
        applySemesterDueDate(contract, req.semester().trim());
        refreshOverdueStatus(contract);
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
        applySemesterDueDate(contract, req.semester().trim());
        refreshOverdueStatus(contract);
        contract.setUpdatedAt(Instant.now());

        TuitionContract saved = contractRepository.save(contract);
        return toDto(saved);
    }

    private void applySemesterDueDate(TuitionContract contract, String semester) {
        LocalDate dueDate = endOfSemester(semester);
        if (dueDate != null) {
            contract.setDueDate(dueDate);
        }
    }

    private TuitionContract refreshOverdueStatus(TuitionContract contract) {
        if (contract.getDueDate() == null) {
            applySemesterDueDate(contract, contract.getSemester());
        }
        LocalDate dueDate = contract.getDueDate();
        long amountDue = contract.getAmountDue() != null ? contract.getAmountDue() : 0L;
        String status = contract.getPaymentStatus();
        if (dueDate != null
                && amountDue > 0
                && LocalDate.now().isAfter(dueDate)
                && ("PENDING".equals(status) || "PARTIAL".equals(status) || status == null)) {
            contract.setPaymentStatus("OVERDUE");
            contract.setUpdatedAt(Instant.now());
            return contractRepository.save(contract);
        }
        return contract;
    }

    private LocalDate endOfSemester(String semester) {
        if (semester == null || semester.isBlank()) {
            return null;
        }
        Matcher matcher = SEMESTER_PATTERN.matcher(semester.trim());
        if (!matcher.matches()) {
            return null;
        }
        int startYear = Integer.parseInt(matcher.group(1));
        String hk = matcher.group(3).toUpperCase(Locale.ROOT);
        if ("HK1".equals(hk)) {
            return LocalDate.of(startYear + 1, 5, 30);
        }
        return LocalDate.of(startYear + 1, 12, 15);
    }

    private ContractResponse toDto(TuitionContract c) {
        LocalDate dueDate = c.getDueDate() != null ? c.getDueDate() : endOfSemester(c.getSemester());
        long amountDue = c.getAmountDue() != null ? c.getAmountDue() : 0L;
        String paymentStatus = c.getPaymentStatus();
        if (dueDate != null
                && amountDue > 0
                && LocalDate.now().isAfter(dueDate)
                && ("PENDING".equals(paymentStatus) || "PARTIAL".equals(paymentStatus))) {
            paymentStatus = "OVERDUE";
        }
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
