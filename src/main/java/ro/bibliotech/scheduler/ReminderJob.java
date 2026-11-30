package ro.bibliotech.scheduler;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import ro.bibliotech.entity.Loan;
import ro.bibliotech.entity.UserStatus;
import ro.bibliotech.repository.LoanRepository;
import ro.bibliotech.service.MailService;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.List;

/** Trimite reamintiri pentru imprumuturile care expira maine: la 08:00, 12:00 si 16:00 (ora Romaniei). */
@Component
@RequiredArgsConstructor
@Slf4j
public class ReminderJob {

    private static final DateTimeFormatter DATE = DateTimeFormatter.ofPattern("dd.MM.yyyy");

    private final LoanRepository loans;
    private final MailService mail;

    @Scheduled(cron = "0 0 8,12,16 * * *", zone = "Europe/Bucharest")
    @Transactional
    public void sendReminders() {
        runFor(LocalDate.now().plusDays(1));
    }

    /** Separat de metoda programata, ca sa poata fi apelat si la teste. */
    @Transactional
    public int runFor(LocalDate dueDate) {
        List<Loan> due = loans.findDueForReminder(dueDate);
        int sent = 0;
        for (Loan l : due) {
            if (l.getUser().getStatus() != UserStatus.ACTIVE) {
                continue;
            }
            if (mail.sendReminder(l.getUser().getEmail(), l.getUser().getFirstName(), l.getBook().getTitle(),
                    l.getDueDate().format(DATE), l.getPenaltyPerDay())) {
                l.setReminderSent(true);
                l.setReminderSentAt(LocalDateTime.now());
                sent++;
            }
        }
        log.info("Reamintiri trimise: {} din {} împrumuturi cu scadența {}", sent, due.size(), dueDate);
        return sent;
    }
}
