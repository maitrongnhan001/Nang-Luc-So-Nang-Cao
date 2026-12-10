package vn.edu.ctu.distributed.web.controller;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import vn.edu.ctu.distributed.common.ApiResponse;
import vn.edu.ctu.distributed.service.AcademicYearService;
import vn.edu.ctu.distributed.service.AcademicYearService.AcademicYearDto;
import vn.edu.ctu.distributed.service.AcademicYearService.CreateAcademicYearRequest;

import java.util.List;

@RestController
@RequestMapping("/api/academic-years")
public class AcademicYearController {

    private final AcademicYearService academicYearService;

    public AcademicYearController(AcademicYearService academicYearService) {
        this.academicYearService = academicYearService;
    }

    @GetMapping
    public ApiResponse<List<AcademicYearDto>> getAcademicYears() {
        return ApiResponse.ok(academicYearService.getAcademicYears());
    }

    @PostMapping
    public ApiResponse<AcademicYearDto> createAcademicYear(@RequestBody CreateAcademicYearRequest req) {
        return ApiResponse.ok(academicYearService.createAcademicYear(req));
    }
}
