package vn.edu.ctu.distributed;

import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.persistence.EntityManager;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.*;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.boot.test.autoconfigure.jdbc.AutoConfigureTestDatabase;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.*;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.annotation.DirtiesContext;
import vn.edu.ctu.distributed.config.ClusterNodeProperties;
import vn.edu.ctu.distributed.repository.CourseRepository;
import vn.edu.ctu.distributed.service.*;
import vn.edu.ctu.distributed.web.dto.GradeDtos.*;
import java.time.LocalDate;
import java.util.UUID;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.mock;

@DataJpaTest(showSql = false, properties = {"spring.flyway.enabled=false", "spring.jpa.hibernate.ddl-auto=validate"})
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Import({GradeService.class, ContractService.class, CourseOfferingPersistenceTest.RedisMocks.class})
@EnabledIfEnvironmentVariable(named = "TEST_DATABASE_URL", matches = ".+")
@DirtiesContext(classMode = DirtiesContext.ClassMode.AFTER_CLASS)
class CourseOfferingPersistenceTest {
    static final String SCHEMA = "course_offering_qa_" + UUID.randomUUID().toString().replace("-", "");
    @DynamicPropertySource static void database(DynamicPropertyRegistry r) {
        Flyway.configure().dataSource(System.getenv("TEST_DATABASE_URL"), System.getenv("TEST_DATABASE_USER"), System.getenv("TEST_DATABASE_PASSWORD"))
                .schemas(SCHEMA).defaultSchema(SCHEMA).locations("classpath:db/migration", "classpath:db/seed")
                .executeInTransaction(false).load().migrate();
        r.add("spring.datasource.url", () -> System.getenv("TEST_DATABASE_URL"));
        r.add("spring.datasource.username", () -> System.getenv("TEST_DATABASE_USER"));
        r.add("spring.datasource.password", () -> System.getenv("TEST_DATABASE_PASSWORD"));
        r.add("spring.datasource.hikari.schema", () -> SCHEMA);
        r.add("spring.jpa.properties.hibernate.default_schema", () -> SCHEMA);
    }
    @AfterAll static void cleanupSchema() throws Exception {
        try (var connection = CourseScheduleMigrationTest.connect(); var statement = connection.createStatement()) {
            statement.execute("DROP SCHEMA IF EXISTS " + SCHEMA + " CASCADE");
        }
    }
    @TestConfiguration static class RedisMocks {
        @Bean @Primary StringRedisTemplate stringRedisTemplate() { return mock(StringRedisTemplate.class); }
    }
    @MockBean(name = "masterStringRedisTemplate") StringRedisTemplate master;
    @MockBean ObjectMapper mapper;
    @MockBean ClusterNodeProperties props;
    @Autowired GradeService service;
    @Autowired CourseRepository courses;
    @Autowired JdbcTemplate jdbc;
    @Autowired EntityManager em;

    private CourseResponse create(String code) {
        // Dates must fall inside 2026-2027 HK1 window: 2026-01-15 .. 2026-05-30
        LocalDate start = LocalDate.of(2026, 2, 1);
        LocalDate end = LocalDate.of(2026, 5, 1);
        return service.createCourse(new CreateCourseRequest(code, "QA offering", 3,
                "2026 - 2027 HK1", 1, "QA lecturer", null, start, end, 40, 60, null, false)).data();
    }
    @Test void creationRoundTripsTheScheduleWithNoCatalogueColumns() {
        var dto = create("QA-OFFER");
        assertEquals(LocalDate.of(2026, 2, 1), dto.startDate());
        assertEquals(LocalDate.of(2026, 1, 15), dto.registrationStartDate());
        em.clear();
        var course = courses.findById(dto.courseId()).orElseThrow();
        assertEquals(LocalDate.of(2026, 1, 15), course.getRegistrationStartDate());
        assertEquals(dto.startDate(), course.getStartDate());
        assertEquals(dto.endDate(), course.getEndDate());
        assertEquals("REGISTRATION", course.getStatus());
        assertFalse(course.canRegister(LocalDate.of(2026, 1, 1)));
        assertTrue(course.canRegister(LocalDate.of(2026, 1, 15)));
        assertEquals(1, jdbc.queryForObject("SELECT COUNT(*) FROM hoc_ky_hoc_phan WHERE ma_hoc_phan='QA-OFFER' AND ngay_bat_dau IS NOT NULL", Integer.class));
    }
    @Test void editingAndRenamingKeepsAnotherTermsSchedule() {
        create("QA-RENAME");
        jdbc.update("""
            INSERT INTO hoc_ky_hoc_phan(id_hoc_ky,ma_hoc_phan,ngay_bat_dau,trang_thai)
            VALUES (8,'QA-RENAME',DATE '2030-01-01','STARTED')
        """);
        LocalDate start = LocalDate.of(2026, 2, 15);
        LocalDate end = LocalDate.of(2026, 5, 15);
        service.updateCourse("QA-RENAME", new UpdateCourseRequest("QA-RENAMED", "Edited", 4, "QA lecturer",
                null, start, end, 40, 60));
        em.clear();
        var course = courses.findById("QA-RENAMED").orElseThrow();
        assertEquals(start, course.getStartDate());
        assertEquals("STARTED", course.getStatusForSemester("2026 - 2027 HK2"));
        assertEquals("2030-01-01", jdbc.queryForObject("SELECT ngay_bat_dau::text FROM hoc_ky_hoc_phan WHERE ma_hoc_phan='QA-RENAMED' AND id_hoc_ky=8", String.class));
    }
    @Test void cancellationPersistsOnlyOnCurrentOffering() {
        create("QA-CANCEL");
        jdbc.update("INSERT INTO hoc_ky_hoc_phan(id_hoc_ky,ma_hoc_phan,trang_thai) VALUES (8,'QA-CANCEL','STARTED')");
        service.cancelCourse("QA-CANCEL");
        em.clear();
        var course = courses.findById("QA-CANCEL").orElseThrow();
        assertEquals("CANCELLED", course.getStatus());
        assertEquals(LocalDate.now(), course.getCancelledDate());
        assertFalse(course.canRegister(LocalDate.now()));
        assertEquals("STARTED", course.getStatusForSemester("2026 - 2027 HK2"));
    }
    @Test void automaticStatusUpdatesTheOffering() {
        create("QA-STATUS");
        jdbc.update("UPDATE hoc_ky_hoc_phan SET ngay_bat_dau=?, ngay_ket_thuc=? WHERE ma_hoc_phan='QA-STATUS' AND id_hoc_ky=7",
                LocalDate.now().minusDays(1), LocalDate.now().plusMonths(2));
        em.clear();
        var list = service.listCourses("2026 - 2027 HK1", null, "QA-STATUS");
        assertEquals("STARTED", list.data().items().get(0).status());
        assertEquals("STARTED", jdbc.queryForObject("SELECT trang_thai FROM hoc_ky_hoc_phan WHERE ma_hoc_phan='QA-STATUS' AND id_hoc_ky=7", String.class));
    }
    @Test void passedEndDateCompletesTheCourseAndPreservesGrades() {
        create("QA-ENDED");
        jdbc.update("UPDATE hoc_phan SET ten_giang_vien=NULL, so_luong_dang_ky=1 WHERE ma_hoc_phan='QA-ENDED'");
        jdbc.update("UPDATE hoc_ky_hoc_phan SET ngay_bat_dau=?, ngay_ket_thuc=?, trang_thai='STARTED' WHERE ma_hoc_phan='QA-ENDED' AND id_hoc_ky=7",
                LocalDate.now().minusMonths(2), LocalDate.now().minusDays(1));
        jdbc.update("""
            INSERT INTO diem_so(ma_sinh_vien,ma_hoc_phan,id_hoc_ky,hoc_ky,trang_thai)
            VALUES ('SV20210001','QA-ENDED',7,'2026 - 2027 HK1','DRAFT')
        """);
        em.clear();
        var list = service.listCourses("2026 - 2027 HK1", null, "QA-ENDED");
        assertEquals("COMPLETED", list.data().items().get(0).status());
        assertFalse(list.data().items().get(0).canRegister());
        assertEquals("COMPLETED", jdbc.queryForObject("SELECT trang_thai FROM hoc_ky_hoc_phan WHERE ma_hoc_phan='QA-ENDED' AND id_hoc_ky=7", String.class));
        assertNull(jdbc.queryForObject("SELECT ngay_huy FROM hoc_ky_hoc_phan WHERE ma_hoc_phan='QA-ENDED' AND id_hoc_ky=7", LocalDate.class));
        assertEquals(1, jdbc.queryForObject("SELECT COUNT(*) FROM diem_so WHERE ma_hoc_phan='QA-ENDED' AND id_hoc_ky=7", Integer.class));
    }
}
