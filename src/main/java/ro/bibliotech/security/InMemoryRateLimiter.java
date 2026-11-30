package ro.bibliotech.security;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Limitator de cereri in memorie (fereastra fixa), fara dependente externe.
 * Folosit la login (blocare dupa prea multe parole gresite) si la endpoint-urile publice
 * (inregistrare, coduri pe email), ca sa nu se poata ghici parole sau coduri prin incercari repetate.
 * Atentie: starea e in memoria unei singure instante; la mai multe instante se muta in Redis sau in baza de date.
 */
@Component
@ConditionalOnProperty(name = "bibliotech.rate-limit.store", havingValue = "memory", matchIfMissing = true)
public class InMemoryRateLimiter implements RateLimiter {

    /** start, numar, durata ferestrei (ms) */
    private final ConcurrentHashMap<String, long[]> entries = new ConcurrentHashMap<>();
    private volatile long lastCleanup = System.currentTimeMillis();

    /** Numara cererea si spune daca mai ai voie (cel mult max cereri pe fereastra). */
    @Override
    public boolean allow(String key, int max, Duration window) {
        long now = System.currentTimeMillis();
        long w = window.toMillis();
        boolean[] ok = {true};
        entries.compute(key, (k, v) -> {
            if (v == null || now - v[0] >= v[2]) {
                return new long[]{now, 1, w};
            }
            if (v[1] >= max) {
                ok[0] = false;
                return v;
            }
            v[1]++;
            return v;
        });
        cleanup(now);
        return ok[0];
    }

    /** Doar citeste: a atins cheia limita de esecuri in fereastra curenta? */
    @Override
    public boolean isLocked(String key, int max) {
        long[] v = entries.get(key);
        return v != null && System.currentTimeMillis() - v[0] < v[2] && v[1] >= max;
    }

    /** Inregistreaza un esec (parola gresita). */
    @Override
    public void fail(String key, Duration window) {
        long now = System.currentTimeMillis();
        long w = window.toMillis();
        entries.compute(key, (k, v) -> {
            if (v == null || now - v[0] >= v[2]) {
                return new long[]{now, 1, w};
            }
            v[1]++;
            return v;
        });
        cleanup(now);
    }

    @Override
    public void reset(String key) {
        entries.remove(key);
    }

    /** Scoate intrarile expirate, cel mult o data pe minut, ca harta sa nu creasca la nesfarsit. */
    private void cleanup(long now) {
        if (now - lastCleanup < 60_000) {
            return;
        }
        lastCleanup = now;
        entries.entrySet().removeIf(e -> now - e.getValue()[0] >= e.getValue()[2]);
    }
}
