package ro.bibliotech.config;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;

/** Regulile de imprumut, din application.properties (prefix bibliotech.loan). */
@Component
@ConfigurationProperties(prefix = "bibliotech.loan")
public class LoanProperties {

    private int days = 14;
    private int maxActive = 5;
    private BigDecimal penaltyPerDay = new BigDecimal("50.00");

    public int getDays() {
        return days;
    }

    public void setDays(int days) {
        this.days = days;
    }

    public int getMaxActive() {
        return maxActive;
    }

    public void setMaxActive(int maxActive) {
        this.maxActive = maxActive;
    }

    public BigDecimal getPenaltyPerDay() {
        return penaltyPerDay;
    }

    public void setPenaltyPerDay(BigDecimal penaltyPerDay) {
        this.penaltyPerDay = penaltyPerDay;
    }
}
