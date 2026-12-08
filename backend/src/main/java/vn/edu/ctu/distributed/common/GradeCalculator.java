package vn.edu.ctu.distributed.common;

import java.math.BigDecimal;
import java.math.RoundingMode;

/**
 * Shared utility for computing weighted course total scores.
 */
public final class GradeCalculator {

    private GradeCalculator() {
        // Prevent instantiation
    }

    /**
     * Compute weighted total score rounded to 1 decimal place (HALF_UP) using integer percentage weights.
     */
    public static BigDecimal computeTotalScore(BigDecimal midtermScore, BigDecimal finalScore, int mWeight, int fWeight) {
        return midtermScore.multiply(BigDecimal.valueOf(mWeight))
                .add(finalScore.multiply(BigDecimal.valueOf(fWeight)))
                .divide(new BigDecimal("100.00"), 2, RoundingMode.HALF_UP)
                .setScale(1, RoundingMode.HALF_UP);
    }
}
