package vn.edu.ctu.distributed;

import org.junit.jupiter.api.Test;
import vn.edu.ctu.distributed.common.GradeCalculator;

import java.math.BigDecimal;

import static org.junit.jupiter.api.Assertions.assertEquals;

class GradeCalculatorTest {

    @Test
    void computeTotalScore_default40_60Weights() {
        BigDecimal result = GradeCalculator.computeTotalScore(
                new BigDecimal("8.0"),
                new BigDecimal("6.0"),
                40,
                60
        );
        assertEquals(new BigDecimal("6.8"), result);
        assertEquals(1, result.scale());
    }

    @Test
    void computeTotalScore_custom50_50Weights() {
        BigDecimal result = GradeCalculator.computeTotalScore(
                new BigDecimal("8.0"),
                new BigDecimal("6.0"),
                50,
                50
        );
        assertEquals(new BigDecimal("7.0"), result);
        assertEquals(1, result.scale());
    }

    @Test
    void computeTotalScore_custom30_70Weights_doubleRounding() {
        BigDecimal result = GradeCalculator.computeTotalScore(
                new BigDecimal("7.5"),
                new BigDecimal("8.25"),
                30,
                70
        );
        assertEquals(new BigDecimal("8.0"), result);
        assertEquals(1, result.scale());
    }
}
