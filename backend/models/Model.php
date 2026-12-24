<?php
declare(strict_types=1);

/**
 * Small active-record style base class on top of PDO (prepared statements only).
 * Subclasses declare $table, $columns (writable), and $json (JSON-typed columns).
 */
abstract class Model
{
    protected static string $table;
    protected static array $columns = [];
    protected static array $json = [];
    protected static string $orderBy = 'id DESC';

    protected static function db(): PDO
    {
        return Database::pdo();
    }

    protected static function hydrate(?array $row): ?array
    {
        if (!$row) {
            return null;
        }
        foreach (static::$json as $col) {
            if (array_key_exists($col, $row) && is_string($row[$col])) {
                $row[$col] = json_decode($row[$col], true);
            }
        }
        return $row;
    }

    public static function find(int $id): ?array
    {
        $st = static::db()->prepare('SELECT * FROM `' . static::$table . '` WHERE id = ?');
        $st->execute([$id]);
        return static::hydrate($st->fetch() ?: null);
    }

    public static function all(string $where = '1', array $args = [], ?string $order = null, ?int $limit = null, int $offset = 0): array
    {
        $sql = 'SELECT * FROM `' . static::$table . "` WHERE {$where} ORDER BY " . ($order ?? static::$orderBy);
        if ($limit !== null) {
            $sql .= ' LIMIT ' . (int) $limit . ' OFFSET ' . (int) $offset;
        }
        $st = static::db()->prepare($sql);
        $st->execute($args);
        return array_map([static::class, 'hydrate'], $st->fetchAll());
    }

    public static function count(string $where = '1', array $args = []): int
    {
        $st = static::db()->prepare('SELECT COUNT(*) FROM `' . static::$table . "` WHERE {$where}");
        $st->execute($args);
        return (int) $st->fetchColumn();
    }

    /** Keep only writable columns and encode JSON ones. */
    protected static function prepare(array $data): array
    {
        $out = [];
        foreach (static::$columns as $col) {
            if (!array_key_exists($col, $data)) {
                continue;
            }
            $v = $data[$col];
            if (in_array($col, static::$json, true) && $v !== null && !is_string($v)) {
                $v = json_encode($v, JSON_UNESCAPED_UNICODE);
            }
            $out[$col] = $v;
        }
        return $out;
    }

    public static function create(array $data): int
    {
        $d = static::prepare($data);
        if (!$d) {
            throw new HttpException(422, 'No valid fields');
        }
        $cols = implode(',', array_map(fn($c) => "`{$c}`", array_keys($d)));
        $ph = implode(',', array_fill(0, count($d), '?'));
        $st = static::db()->prepare('INSERT INTO `' . static::$table . "` ({$cols}) VALUES ({$ph})");
        $st->execute(array_values($d));
        return (int) static::db()->lastInsertId();
    }

    public static function update(int $id, array $data): void
    {
        $d = static::prepare($data);
        if (!$d) {
            return;
        }
        $set = implode(',', array_map(fn($c) => "`{$c}` = ?", array_keys($d)));
        $st = static::db()->prepare('UPDATE `' . static::$table . "` SET {$set} WHERE id = ?");
        $st->execute([...array_values($d), $id]);
    }

    public static function delete(int $id): void
    {
        $st = static::db()->prepare('DELETE FROM `' . static::$table . '` WHERE id = ?');
        $st->execute([$id]);
    }

    public static function table(): string { return static::$table; }
    public static function columns(): array { return static::$columns; }
}
