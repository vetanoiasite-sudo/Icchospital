<?php
declare(strict_types=1);

/**
 * Very small per-IP rate limiter for public form endpoints (file based, 10 requests / minute).
 */
final class RateLimitMiddleware
{
    public function handle(Request $req): void
    {
        if ($req->method !== 'POST') {
            return;
        }
        $dir = BACKEND_PATH . '/uploads/.ratelimit';
        if (!is_dir($dir)) {
            @mkdir($dir, 0775, true);
        }
        $file = $dir . '/' . sha1($req->ip() . $req->path);
        $now = time();
        $hits = is_file($file) ? array_filter(array_map('intval', file($file, FILE_IGNORE_NEW_LINES)), fn($t) => $t > $now - 60) : [];
        if (count($hits) >= (int) Env::get('RATE_LIMIT_PER_MIN', '10')) {
            throw new HttpException(429, 'Too many requests, please try again shortly.');
        }
        $hits[] = $now;
        file_put_contents($file, implode("\n", $hits), LOCK_EX);
    }
}
