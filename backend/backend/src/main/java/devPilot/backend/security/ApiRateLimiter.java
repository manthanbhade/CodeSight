package devPilot.backend.security;

import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.stereotype.Component;

@Component
public class ApiRateLimiter {

    private final ConcurrentHashMap<String, Window> requests =
            new ConcurrentHashMap<>();

    public boolean allow(UUID userId, String action,
                         int maxRequests, long windowMs) {

        String key = userId + ":" + action;
        long now = System.currentTimeMillis();

        Window window = requests.computeIfAbsent(
                key, k -> new Window(now));

        synchronized (window) {

            if (now - window.startTime >= windowMs) {
                window.startTime = now;
                window.count = 0;
            }

            if (window.count >= maxRequests) {
                return false;
            }

            window.count++;
            return true;
        }
    }

    private static class Window {

        private long startTime;
        private int count;

        private Window(long startTime) {
            this.startTime = startTime;
            this.count = 0;
        }
    }
}