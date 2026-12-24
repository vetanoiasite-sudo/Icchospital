<?php
declare(strict_types=1);

final class Page extends Model
{
    protected static string $table = 'pages';
    protected static array $columns = ['slug', 'template', 'title', 'seo_title', 'seo_description', 'blocks', 'status'];
    protected static array $json = ['blocks'];
    protected static string $orderBy = 'id ASC';

    /** Lightweight index used by the SPA to build its routes (same URLs as the WP site). */
    public static function index(): array
    {
        return Database::pdo()->query("SELECT page_key, slug, template, title, seo_title, seo_description
            FROM pages WHERE status = 'publish' ORDER BY id")->fetchAll();
    }

    public static function byKeyOrSlug(string $k): ?array
    {
        $rows = self::all('(page_key = ? OR slug = ?) AND status = ?', [$k, $k, 'publish']);
        if (!$rows) {
            return null;
        }
        $page = $rows[0];
        $st = Database::pdo()->prepare('SELECT section_key, data FROM page_sections WHERE page_id = ? ORDER BY position');
        $st->execute([$page['id']]);
        $sections = [];
        foreach ($st->fetchAll() as $s) {
            $sections[$s['section_key']] = json_decode($s['data'], true);
        }
        $page['sections'] = $sections;
        return $page;
    }

    public static function saveSection(int $pageId, string $key, array $data, int $position = 0): void
    {
        $st = Database::pdo()->prepare('INSERT INTO page_sections (page_id, section_key, position, data) VALUES (?, ?, ?, ?)
            ON DUPLICATE KEY UPDATE data = VALUES(data), position = VALUES(position)');
        $st->execute([$pageId, $key, $position, json_encode($data, JSON_UNESCAPED_UNICODE)]);
    }
}
