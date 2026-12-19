from collections import defaultdict, deque
import time
from fastapi import HTTPException, Request, status

from app.core.config import settings


class SlidingWindowRateLimiter:
    """In-memory sliding-window rate limiter for abuse protection."""

    def __init__(self, max_requests: int, window_seconds: int, scope: str):
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self.scope = scope
        self._buckets: dict[str, deque[float]] = defaultdict(deque)

    def reset(self) -> None:
        self._buckets.clear()

    def __call__(self, request: Request) -> None:
        if not settings.RATE_LIMIT_ENABLED:
            return

        client_ip = request.client.host if request.client else "unknown"
        key = f"{self.scope}:{client_ip}"
        now = time.monotonic()
        cutoff = now - self.window_seconds

        bucket = self._buckets[key]
        while bucket and bucket[0] < cutoff:
            bucket.popleft()

        if len(bucket) >= self.max_requests:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail=f"Too many {self.scope} attempts. Please wait a moment and try again.",
            )
        bucket.append(now)


pool_write_rate_limiter = SlidingWindowRateLimiter(max_requests=40, window_seconds=60, scope="pool_action")
payment_rate_limiter = SlidingWindowRateLimiter(max_requests=25, window_seconds=60, scope="payment")
otp_rate_limiter = SlidingWindowRateLimiter(max_requests=15, window_seconds=60, scope="otp_verify")
admin_reset_rate_limiter = SlidingWindowRateLimiter(max_requests=5, window_seconds=60, scope="demo_reset")
