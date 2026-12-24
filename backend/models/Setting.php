<?php
declare(strict_types=1);

final class Setting
{
    public static function all(): array
    {
        $out = [];
        foreach (Database::pdo()->query('SELECT `key`, `value` FROM settings')->fetchAll() as $r) {
            $out[$r['key']] = json_decode($r['value'], true);
        }
        return $out;
    }

    public static function set(string $key, mixed $value): void
    {
        $st = Database::pdo()->prepare('INSERT INTO settings (`key`, `value`) VALUES (?, ?) ON DUPLICATE KEY UPDATE `value` = VALUES(`value`)');
        $st->execute([$key, json_encode($value, JSON_UNESCAPED_UNICODE)]);
    }
}
