<?php
declare(strict_types=1);

/**
 * Shared bootstrap: autoloading, env, error handling. Used by the API and CLI tools.
 */
define('BACKEND_PATH', dirname(__DIR__));

spl_autoload_register(static function (string $class): void {
    foreach (['config', 'api', 'controllers', 'models', 'middleware', 'services'] as $dir) {
        $file = BACKEND_PATH . "/{$dir}/{$class}.php";
        if (is_file($file)) {
            require $file;
            return;
        }
    }
});

Env::load(BACKEND_PATH . '/.env');
date_default_timezone_set(Env::get('APP_TIMEZONE', 'Africa/Cairo'));
mb_internal_encoding('UTF-8');
