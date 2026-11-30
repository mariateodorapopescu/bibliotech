package ro.bibliotech.security;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Component;

import java.time.Duration;

/**
 * Contoare in Redis: toate instantele backend vad aceleasi incercari de login. Cheia expira singura (TTL = fereastra).
 * Daca Redis nu raspunde, limitarea "se deschide" (cererea trece) si se scrie un avertisment:
 * fara Redis nici sesiunile nu merg, deci nu are rost sa blocam in plus.
 */
@Component
@ConditionalOnProperty(name = "bibliotech.rate-limit.store", havingValue = "redis")
public class RedisRateLimiter implements RateLimiter {

    private static final Logger log = LoggerFactory.getLogger(RedisRateLimiter.class);
    private static final String PREFIX = "bibliotech:rl:";

    private final StringRedisTemplate redis;

    public RedisRateLimiter(StringRedisTemplate redis) {
        this.redis = redis;
    }

    @Override
    public boolean allow(String key, int max, Duration window) {
        try {
            return increment(key, window) <= max;
        } catch (RuntimeException e) {
            log.warn("Redis indisponibil pentru limitare: {}", e.getMessage());
            return true;
        }
    }

    @Override
    public boolean isLocked(String key, int max) {
        try {
            String v = redis.opsForValue().get(PREFIX + key);
            return v != null && Long.parseLong(v) >= max;
        } catch (RuntimeException e) {
            log.warn("Redis indisponibil pentru limitare: {}", e.getMessage());
            return false;
        }
    }

    @Override
    public void fail(String key, Duration window) {
        try {
            increment(key, window);
        } catch (RuntimeException e) {
            log.warn("Redis indisponibil pentru limitare: {}", e.getMessage());
        }
    }

    @Override
    public void reset(String key) {
        try {
            redis.delete(PREFIX + key);
        } catch (RuntimeException e) {
            log.warn("Redis indisponibil pentru limitare: {}", e.getMessage());
        }
    }

    /** Cheia se creeaza mai intai cu TTL (atomic), apoi se incrementeaza: fara chei care raman pentru totdeauna. */
    private long increment(String key, Duration window) {
        String k = PREFIX + key;
        redis.opsForValue().setIfAbsent(k, "0", window);
        Long n = redis.opsForValue().increment(k);
        return n == null ? 1 : n;
    }
}
