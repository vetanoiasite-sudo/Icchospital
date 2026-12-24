<?php
declare(strict_types=1);

final class Menu
{
    /** All menus keyed by slug, with ordered items. */
    public static function all(): array
    {
        $db = Database::pdo();
        $out = [];
        foreach ($db->query('SELECT id, slug, name FROM menus')->fetchAll() as $m) {
            $st = $db->prepare('SELECT id, parent_id, label, url FROM menu_items WHERE menu_id = ? ORDER BY position');
            $st->execute([$m['id']]);
            $out[$m['slug']] = ['name' => $m['name'], 'items' => $st->fetchAll()];
        }
        return $out;
    }
}
