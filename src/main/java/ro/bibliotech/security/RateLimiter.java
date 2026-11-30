package ro.bibliotech.security;

import java.time.Duration;

/**
 * Limitare de cereri / blocare dupa esecuri. Doua implementari, alese cu bibliotech.rate-limit.store:
 * "memory" (o singura instanta, implicit) si "redis" (mai multe instante backend impart aceleasi contoare).
 */
public interface RateLimiter {

    /** Numara cererea si spune daca mai ai voie (cel mult max cereri pe fereastra). */
    boolean allow(String key, int max, Duration window);

    /** Doar citeste: a atins cheia limita de esecuri in fereastra curenta? */
    boolean isLocked(String key, int max);

    /** Inregistreaza un esec (de exemplu parola gresita). */
    void fail(String key, Duration window);

    void reset(String key);
}
