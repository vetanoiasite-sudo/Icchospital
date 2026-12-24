<?php
declare(strict_types=1);

/**
 * REST API front controller.  All routes live under /api.
 * Run locally with:  php -S localhost:8000 -t backend backend/api/devserver.php   (see README)
 */
require dirname(__DIR__) . '/config/bootstrap.php';

CorsMiddleware::apply();
header('X-Content-Type-Options: nosniff');

set_exception_handler(static function (Throwable $e): void {
    if ($e instanceof HttpException) {
        Response::error($e->status, $e->getMessage(), $e->errors);
    }
    error_log((string) $e);
    Response::error(500, Env::get('APP_DEBUG') === '1' ? $e->getMessage() : 'Server error');
});

$router = new Router();
require __DIR__ . '/routes.php';
$router->dispatch(Request::capture(rtrim(Env::get('API_BASE_PATH', '/api'), '/')));
