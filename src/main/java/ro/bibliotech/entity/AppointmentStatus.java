package ro.bibliotech.entity;

/**
 * Starea unei programari de returnare: PENDING = ceruta de membru, CONFIRMED = bibliotecarul a spus „te asteptam”,
 * REJECTED = respinsa (cu motiv), COMPLETED = cartea a fost primita, CANCELLED = anulata de membru.
 */
public enum AppointmentStatus {
    PENDING, CONFIRMED, REJECTED, COMPLETED, CANCELLED;

    /** Programarile care ocupa un loc in interval. */
    public static final java.util.List<AppointmentStatus> ACTIVE = java.util.List.of(PENDING, CONFIRMED);
}
