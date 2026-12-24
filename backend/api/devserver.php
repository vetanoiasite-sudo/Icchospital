<?php
declare(strict_types=1);

/**
 * Router script for PHP's built-in dev server:
 *   php -S localhost:8000 -t backend backend/api/devserver.php
 * Serves /uploads/* statically (with a no-listing guard) and everything under /api via index.php.
 */
$path = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
$root = dirname(__DIR__);

if (str_starts_with($path, '/uploads/')) {
    $file = realpath($root . rawurldecode($path));
    if ($file && str_starts_with($file, realpath($root . '/uploads')) && is_file($file) && !str_contains(basename($file), '.ratelimit')) {
        $types = ['png' => 'image/png', 'jpg' => 'image/jpeg', 'jpeg' => 'image/jpeg', 'webp' => 'image/webp', 'gif' => 'image/gif', 'svg' => 'image/svg+xml'];
        $ext = strtolower(pathinfo($file, PATHINFO_EXTENSION));
        if (isset($types[$ext])) {
            header('Content-Type: ' . $types[$ext]);
            header('Cache-Control: public, max-age=2592000');
            readfile($file);
            return true;
        }
    }
    http_response_code(404);
    return true;
}
require __DIR__ . '/index.php';
return true;
