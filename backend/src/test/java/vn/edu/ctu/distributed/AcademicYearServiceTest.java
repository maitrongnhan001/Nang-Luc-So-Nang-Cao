package vn.edu.ctu.distributed;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import vn.edu.ctu.distributed.common.BusinessRuleException;
import vn.edu.ctu.distributed.repository.AcademicYearRepository;
import vn.edu.ctu.distributed.service.AcademicYearService;
import vn.edu.ctu.distributed.service.AcademicYearService.AcademicYearDto;
import vn.edu.ctu.distributed.service.AcademicYearService.CreateAcademicYearRequest;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class AcademicYearServiceTest {

    private AcademicYearRepository repository;
    private AcademicYearService service;

    @BeforeEach
    void setUp() {
        repository = mock(AcademicYearRepository.class);
        service = new AcademicYearService(repository);
    }

    @Test
    void createAcademicYear_rejectsExistingYearOrRange() {
        when(repository.existsDuplicate("2025 - 2026", 2025, 2026)).thenReturn(true);

        BusinessRuleException ex = assertThrows(
                BusinessRuleException.class,
                () -> service.createAcademicYear(new CreateAcademicYearRequest("2025 - 2026", 2025, 2026))
        );
        assertTrue(ex.getMessage().contains("đã tồn tại"));
        verify(repository, never()).insertAcademicYear(anyInt(), anyString(), anyInt(), anyInt());
    }

    @Test
    void createAcademicYear_rejectsEndYearNotGreaterThanStartYear() {
        BusinessRuleException ex = assertThrows(
                BusinessRuleException.class,
                () -> service.createAcademicYear(new CreateAcademicYearRequest("2027 - 2027", 2027, 2027))
        );
        assertTrue(ex.getMessage().contains("lớn hơn"));
        verify(repository, never()).insertAcademicYear(anyInt(), anyString(), anyInt(), anyInt());
    }

    @Test
    void createAcademicYear_createsYearAndDefaultSemestersWhenNew() {
        when(repository.existsDuplicate("2028 - 2029", 2028, 2029)).thenReturn(false);
        when(repository.findMaxAcademicYearId()).thenReturn(5);
        when(repository.findMaxSemesterId()).thenReturn(10);

        AcademicYearDto dto = service.createAcademicYear(
                new CreateAcademicYearRequest(" 2028  -  2029 ", 2028, 2029)
        );

        assertEquals(6, dto.id());
        assertEquals("2028 - 2029", dto.name());
        assertEquals(2028, dto.startYear());
        assertEquals(2029, dto.endYear());
        assertEquals(2, dto.semesters().size());
        assertEquals("2028 - 2029 HK1", dto.semesters().get(0).code());
        assertEquals("2028 - 2029 HK2", dto.semesters().get(1).code());

        verify(repository).insertAcademicYear(6, "2028 - 2029", 2028, 2029);
        verify(repository).insertSemester(11, "2028 - 2029 HK1", "Học kỳ 1 Năm học 2028 - 2029", 1, 6, 1);
        verify(repository).insertSemester(12, "2028 - 2029 HK2", "Học kỳ 2 Năm học 2028 - 2029", 2, 6, 1);
    }
}
