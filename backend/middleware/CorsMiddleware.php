<?php
declare(strict_types=1);

final class CorsMiddleware
{
    /** Sends CORS headers for the configured front-end origin(s). Handles pre-flight. */
    public static function apply(): void
    {
        $allowed = array_filter(array_map('trim', explode(',', Env::get('CORS_ORIGINS', 'http://localhost:5173'))));
        $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
        if ($origin !== '' && (in_array('*', $allowed, true) || in_array($origin, $allowed, true))) {
            header("Access-Control-Allow-Origin: {$origin}");
            header('Vary: Origin');
            header('Access-Control-Allow-Headers: Content-Type, Authorization');
            header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
        }
        if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') {
            http_response_code(204);
            exit;
        }
    }
}
