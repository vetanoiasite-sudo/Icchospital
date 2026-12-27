<?php
declare(strict_types=1);

final class Doctor extends Model
{
    protected static string $table = 'doctors';
    protected static array $columns = ['slug', 'name', 'specialty_summary', 'image', 'profile_image', 'avatar_image', 'bio', 'stats', 'sections', 'seo_description', 'featured', 'featured_order', 'book_enabled', 'status', 'position', 'published_at'];
    protected static array $json = ['stats', 'sections'];
    protected static string $orderBy = 'position ASC, id ASC';

    /** Public listing: optional name search and specialty filter, with pagination. */
    public static function listing(?string $q, ?string $specialty, int $page, int $perPage, bool $onlyPublished = true): array
    {
        $where = [];
        $args = [];
        if ($onlyPublished) {
            $where[] = "d.status = 'publish'";
        }
        if ($q !== null && $q !== '') {
            $where[] = '(d.name LIKE ? OR d.specialty_summary LIKE ?)';
            $like = '%' . str_replace(['%', '_'], ['\\%', '\\_'], $q) . '%';
            array_push($args, $like, $like);
        }
        if ($specialty !== null && $specialty !== '') {
            $where[] = 'EXISTS (SELECT 1 FROM doctor_specialty ds JOIN specialties s ON s.id = ds.specialty_id
                        WHERE ds.doctor_id = d.id AND (s.slug = ? OR s.id = ?))';
            array_push($args, $specialty, (int) $specialty);
        }
        $w = $where ? implode(' AND ', $where) : '1';
        $db = Database::pdo();

        $st = $db->prepare("SELECT COUNT(*) FROM doctors d WHERE {$w}");
        $st->execute($args);
        $total = (int) $st->fetchColumn();

        $offset = max(0, ($page - 1) * $perPage);
        $st = $db->prepare("SELECT d.id, d.slug, d.name, d.specialty_summary, d.image, d.featured, d.book_enabled, d.status
                            FROM doctors d WHERE {$w} ORDER BY d.position ASC, d.id ASC LIMIT " . (int) $perPage . ' OFFSET ' . (int) $offset);
        $st->execute($args);
        $rows = $st->fetchAll();
        self::attachSpecialties($rows);

        return ['items' => $rows, 'total' => $total, 'page' => $page, 'per_page' => $perPage, 'pages' => (int) ceil($total / max(1, $perPage))];
    }

    public static function bySlug(string $slug): ?array
    {
        $rows = self::all('slug = ?', [$slug]);
        if (!$rows) {
            return null;
        }
        $row = $rows[0];
        $list = [&$row];
        self::attachSpecialties($list);
        return $row;
    }

    public static function featured(int $limit = 4): array
    {
        $rows = Database::pdo()->query("SELECT id, slug, name, specialty_summary, image, book_enabled FROM doctors
            WHERE status = 'publish' AND featured = 1 ORDER BY (featured_order = 0), featured_order, position, id LIMIT " . (int) $limit)->fetchAll();
        return $rows;
    }

    /** Home page team: the chosen doctors in the order set in the admin (first = rightmost in the RTL grid). */
    public static function saveHomeSelection(array $ids): void
    {
        $db = Database::pdo();
        $ids = array_values(array_unique(array_filter(array_map('intval', $ids), static fn ($i) => $i > 0)));
        $db->beginTransaction();
        $db->exec('UPDATE doctors SET featured = 0, featured_order = 0');
        $up = $db->prepare('UPDATE doctors SET featured = 1, featured_order = ? WHERE id = ?');
        foreach ($ids as $i => $id) {
            $up->execute([$i + 1, $id]);
        }
        $db->commit();
    }

    public static function attachSpecialties(array &$rows): void
    {
        if (!$rows) {
            return;
        }
        $ids = array_column($rows, 'id');
        $ph = implode(',', array_fill(0, count($ids), '?'));
        $st = Database::pdo()->prepare("SELECT ds.doctor_id, s.id, s.slug, s.name FROM doctor_specialty ds
            JOIN specialties s ON s.id = ds.specialty_id WHERE ds.doctor_id IN ({$ph})");
        $st->execute($ids);
        $map = [];
        foreach ($st->fetchAll() as $r) {
            $map[$r['doctor_id']][] = ['id' => (int) $r['id'], 'slug' => $r['slug'], 'name' => $r['name']];
        }
        foreach ($rows as &$row) {
            $row['specialties'] = $map[$row['id']] ?? [];
        }
    }

    /** Replace the doctor's specialties with the given ids. */
    public static function syncSpecialties(int $doctorId, array $specialtyIds): void
    {
        $db = Database::pdo();
        $db->prepare('DELETE FROM doctor_specialty WHERE doctor_id = ?')->execute([$doctorId]);
        $ins = $db->prepare('INSERT IGNORE INTO doctor_specialty (doctor_id, specialty_id) VALUES (?, ?)');
        foreach (array_unique(array_map('intval', $specialtyIds)) as $sid) {
            $ins->execute([$doctorId, $sid]);
        }
    }
}
