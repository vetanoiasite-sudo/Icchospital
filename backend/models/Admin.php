<?php
declare(strict_types=1);

final class Admin
{
    private const TTL_HOURS = 12;

    public static function login(string $username, string $password): ?string
    {
        $db = Database::pdo();
        $st = $db->prepare('SELECT id, password_hash FROM admins WHERE username = ?');
        $st->execute([$username]);
        $row = $st->fetch();
        // constant-ish time compare even when the user does not exist
        $hash = $row['password_hash'] ?? '$2y$10$usesomesillystringforsalt$1234567890123456789012345678901';
        if (!password_verify($password, $hash) || !$row) {
            return null;
        }
        $token = bin2hex(random_bytes(32));
        $db->prepare('DELETE FROM admin_tokens WHERE expires_at < NOW()')->execute();
        $db->prepare('INSERT INTO admin_tokens (token_hash, admin_id, expires_at) VALUES (?, ?, DATE_ADD(NOW(), INTERVAL ' . self::TTL_HOURS . ' HOUR))')
            ->execute([hash('sha256', $token), $row['id']]);
        return $token;
    }

    public static function fromToken(string $token): ?array
    {
        $st = Database::pdo()->prepare('SELECT a.id, a.username FROM admin_tokens t JOIN admins a ON a.id = t.admin_id
            WHERE t.token_hash = ? AND t.expires_at > NOW()');
        $st->execute([hash('sha256', $token)]);
        return $st->fetch() ?: null;
    }

    public static function logout(string $token): void
    {
        Database::pdo()->prepare('DELETE FROM admin_tokens WHERE token_hash = ?')->execute([hash('sha256', $token)]);
    }

    public static function create(string $username, string $password): void
    {
        Database::pdo()->prepare('INSERT INTO admins (username, password_hash) VALUES (?, ?)
            ON DUPLICATE KEY UPDATE password_hash = VALUES(password_hash)')
            ->execute([$username, password_hash($password, PASSWORD_DEFAULT)]);
    }
}
